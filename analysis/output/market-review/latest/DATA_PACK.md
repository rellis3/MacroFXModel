# Market Review Data Pack: 2026-12-31

Fetched 2026-12-31T03:00:55+00:00. Descriptive numbers for the weekly review (read with `education/market_reviews/PLAYBOOK.md`). Correlations are of daily moves: last 20 sessions vs the 60 before. They are noisy; a flip is a question, not a signal.

**Data notes:** fred DGS2: The read operation timed out · fred DFII10: The read operation timed out · fred T10YIE: The read operation timed out · fred BAMLH0A0HYM2: The read operation timed out · fred BAMLC0A0CM: The read operation timed out · calendar 2027-01-01: The read operation timed out · calendar 2027-01-02: The read operation timed out · calendar 2027-01-03: The read operation timed out · calendar 2027-01-04: The read operation timed out · calendar 2027-01-05: The read operation timed out · calendar 2027-01-06: The read operation timed out · calendar 2027-01-07: The read operation timed out · FRED DGS2 missing: US 2y = US 5y stand-in for this run · No local OAT/Bund futures: French spread proxy unavailable · Stale (> 5 days old): GB10Y, US_GB10

## 1. Regime gauges: which story is the market trading?

| Pair | Recent | Before | Textbook sign | Status | What it means |
|---|---|---|---|---|---|
| CL=F vs US10Y | +0.57 | +0.05 | + | textbook | Oil vs yields: + = oil is an inflation story; - = oil is a growth tax (2008-style) |
| ^NDX vs US10Y | +0.56 | +0.38 | − | INVERTED | Stocks vs yields: - = rates drive stocks; + = growth scare, bonds hedge stocks |
| HYG_TLT vs ^NDX | +0.81 | +0.43 | + | textbook | Credit vs tech: high + = credit and equities are one trade (credit stress leading) |
| DX-Y.NYB vs ^GSPC | -0.37 | +0.10 | − | textbook | Dollar vs stocks: - = safe-haven dollar; ~0/+ = "sell America" or liquidity dash |
| AUDUSD=X vs ^NDX | +0.60 | +0.27 | + | textbook | Aussie vs tech: near 0 = AUD trading commodities not risk |
| BTC-USD vs ^NDX | +0.42 | +0.53 | + | textbook | Bitcoin vs tech: high = one liquidity complex |
| XLE vs CL=F | +0.68 | +0.34 | + | textbook | Energy stocks vs oil: falling = equity investors fade the oil move |
| USDJPY=X vs US10Y | -0.13 | +0.38 | + | weak | Yen vs yields: high = yen is a pure rates trade |

Equity vol vs bond vol: VIX 16.8 (1y pct 40) · MOVE 89 (1y pct 73). When bond vol leads equity vol, the stress is in rates/credit first.

## 2. G10 FX

### EURUSD  `EURUSD=X`  1.06 (2026-12-31)
**Move:** 1w -0.7% · 4w -2.0% (70th pct of 2y 4w moves) · 13w -5.8% · 52w range position 0% (lo 1.06 / hi 1.202)
**Drivers (recent corr):** US_EA2 -0.44 [textbook] · US_DE10 -0.25 [weak] · FR_DE (missing) · ^STOXX50E +0.50 [textbook] · BZ=F -0.10 [weak] → **in charge: ^STOXX50E** (Euro equities / euro-area growth)
**Last 20 sessions decomposed (R² 0.05, n=60):** actual -2.0% = US_EA2 +0.1% · US_DE10 -0.0% · ^STOXX50E +0.0% · BZ=F -0.0% · unexplained -2.0%
**Positioning (CFTC EURO FX, 2026-12-28, + = long EURUSD):** lev funds -84,354 (-10% OI, 4w -21,653, 1st pct of 3y) · asset mgrs +238,972 (+28% OI, 4w +50,735, 27th pct of 3y)

### USDJPY  `USDJPY=X`  162.4 (2026-12-31)
**Move:** 1w +0.4% · 4w +0.9% (34th pct of 2y 4w moves) · 13w +2.8% · 52w range position 87% (lo 152.5 / hi 163.9)
**Drivers (recent corr):** US10Y -0.13 [weak] · US_JP10 +0.25 [weak] · ^NDX -0.18 [weak] · ^VIX +0.17 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.22, n=59):** actual +1.1% = US10Y -0.0% · ^VIX +0.0% · ^NDX -0.0% · US_JP10 -0.0% · unexplained +1.2%
**Positioning (CFTC JAPANESE YEN, 2026-12-28, + = long USDJPY):** lev funds +40,599 (+11% OI, 4w +15,087, 47th pct of 3y) · asset mgrs +29,329 (+8% OI, 4w +82,376, 72nd pct of 3y)

### GBPUSD  `GBPUSD=X`  1.27 (2026-12-31)
**Move:** 1w -0.4% · 4w -2.1% (74th pct of 2y 4w moves) · 13w -3.8% · 52w range position 0% (lo 1.27 / hi 1.383)
**Drivers (recent corr):** US_GB10 -0.32 [textbook] · GB10Y +0.12 [weak] · ^GSPC +0.42 [textbook] · EURUSD=X +0.92 [textbook] → **in charge: EURUSD=X** (European block move)
**Last 20 sessions decomposed (R² 0.80, n=53):** actual -2.4% = EURUSD=X -2.0% · US_GB10 -0.3% · GB10Y +0.1% · ^GSPC +0.1% · unexplained -0.3%
**Positioning (CFTC BRITISH POUND, 2026-12-28, + = long GBPUSD):** lev funds -4,347 (-2% OI, 4w -25,040, 2nd pct of 3y) · asset mgrs -23,517 (-9% OI, 4w +71,068, 77th pct of 3y)

### USDCAD  `USDCAD=X`  1.442 (2026-12-31)
**Move:** 1w +0.3% · 4w +1.0% (48th pct of 2y 4w moves) · 13w +1.4% · 52w range position 93% (lo 1.349 / hi 1.448)
**Drivers (recent corr):** CL=F -0.11 [weak] · US_CA2 +0.48 [textbook] · ^GSPC -0.45 [textbook] → **in charge: US_CA2** (US-Canada 2y rate gap)
**Last 20 sessions decomposed (R² 0.22, n=60):** actual +1.0% = US_CA2 +0.4% · CL=F +0.1% · ^GSPC +0.0% · unexplained +0.4%
**Positioning (CFTC CANADIAN DOLLAR, 2026-12-28, + = long USDCAD):** lev funds +58,220 (+18% OI, 4w -6,136, 56th pct of 3y) · asset mgrs +98,647 (+31% OI, 4w +70,528, 73rd pct of 3y)

### AUDUSD  `AUDUSD=X`  0.6495 (2026-12-31)
**Move:** 1w -0.1% · 4w -1.9% (66th pct of 2y 4w moves) · 13w -6.3% · 52w range position 12% (lo 0.6392 / hi 0.7255)
**Drivers (recent corr):** HG=F +0.64 [textbook] · ^NDX +0.60 [textbook] · GC=F +0.44 [textbook] → **in charge: HG=F** (Copper: China / metals demand)
**Last 20 sessions decomposed (R² 0.16, n=60):** actual -1.9% = GC=F +0.2% · HG=F -0.1% · ^NDX -0.0% · unexplained -2.0%
**Positioning (CFTC AUSTRALIAN DOLLAR, 2026-12-28, + = long AUDUSD):** lev funds +22,614 (+8% OI, 4w +12,993, 68th pct of 3y) · asset mgrs -83,602 (-28% OI, 4w +53,958, 15th pct of 3y)

### NZDUSD  `NZDUSD=X`  0.535 (2026-12-31)
**Move:** 1w -0.5% · 4w -0.7% (24th pct of 2y 4w moves) · 13w -4.5% · 52w range position 5% (lo 0.5316 / hi 0.6076)
**Drivers (recent corr):** AUDUSD=X +0.83 [textbook] · ^GSPC +0.47 [textbook] · US2Y -0.07 [weak] → **in charge: AUDUSD=X** (Antipodean block)
**Last 20 sessions decomposed (R² 0.47, n=60):** actual -0.7% = AUDUSD=X -1.3% · US2Y +0.1% · ^GSPC -0.0% · unexplained +0.5%
**Positioning (CFTC NZ DOLLAR, 2026-12-28, + = long NZDUSD):** lev funds -16,754 (-12% OI, 4w +2,253, 21st pct of 3y) · asset mgrs -40,010 (-30% OI, 4w +10,346, 27th pct of 3y)

### USDCHF  `USDCHF=X`  0.8693 (2026-12-31)
**Move:** 1w +0.4% · 4w +1.9% (65th pct of 2y 4w moves) · 13w +4.7% · 52w range position 97% (lo 0.7632 / hi 0.8726)
**Drivers (recent corr):** US10Y -0.05 [weak] · ^VIX +0.58 [INVERTED] · GC=F -0.54 [textbook] → **in charge: ^VIX** (Safe haven: CHF up in stress)
**Last 20 sessions decomposed (R² 0.15, n=60):** actual +1.9% = GC=F +0.1% · US10Y -0.1% · ^VIX -0.0% · unexplained +1.9%
**Positioning (CFTC SWISS FRANC, 2026-12-28, + = long USDCHF):** lev funds +15,137 (+15% OI, 4w +3,082, 89th pct of 3y) · asset mgrs +26,131 (+27% OI, 4w +11,504, 36th pct of 3y)


## 3. G10 crosses

### AUDNZD  `AUDNZD=X`  1.214 (2026-12-31)
**Move:** 1w +0.3% · 4w -1.2% (62nd pct of 2y 4w moves) · 13w -1.9% · 52w range position 59% (lo 1.155 / hi 1.254)
**Drivers (recent corr):** HG=F +0.51 [textbook] · ^AXJO +0.11 [weak] → **in charge: HG=F** (Metals (AUD) vs dairy (NZD))
**Last 20 sessions decomposed (R² 0.07, n=60):** actual -1.2% = HG=F -0.1% · ^AXJO -0.0% · unexplained -1.1%

### EURGBP  `EURGBP=X`  0.8345 (2026-12-31)
**Move:** 1w -0.3% · 4w +0.1% (8th pct of 2y 4w moves) · 13w -2.1% · 52w range position 5% (lo 0.8324 / hi 0.8748)
**Drivers (recent corr):** GB10Y +0.17 [weak] · FR_DE (missing) → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.00, n=53):** actual +0.0% = GB10Y -0.0% · unexplained +0.1%

### EURCHF  `EURCHF=X`  0.9212 (2026-12-31)
**Move:** 1w -0.3% · 4w -0.1% (7th pct of 2y 4w moves) · 13w -1.4% · 52w range position 43% (lo 0.9023 / hi 0.9466)
**Drivers (recent corr):** ^STOXX50E -0.42 [INVERTED] · FR_DE (missing) · ^VIX +0.31 [INVERTED] → **in charge: ^STOXX50E** (European risk appetite)
**Last 20 sessions decomposed (R² 0.00, n=60):** actual -0.1% = ^STOXX50E +0.0% · ^VIX -0.0% · unexplained -0.1%


## 4. EM FX

### USDMXN  `USDMXN=X`  19.99 (2026-12-31)
**Move:** 1w +0.4% · 4w +1.4% (47th pct of 2y 4w moves) · 13w +9.1% · 52w range position 100% (lo 16.89 / hi 20)
**Drivers (recent corr):** ^VIX +0.45 [textbook] · ^GSPC -0.42 [textbook] · CL=F -0.09 [weak] · USDBRL=X +0.64 [textbook] → **in charge: USDBRL=X** (LatAm carry block)
**Last 20 sessions decomposed (R² 0.14, n=60):** actual +1.4% = CL=F -0.6% · ^GSPC +0.2% · ^VIX +0.1% · USDBRL=X +0.0% · unexplained +1.7%
**Positioning (CFTC MEXICAN PESO, 2026-12-28, + = long USDMXN):** lev funds -14,162 (-9% OI, 4w +44,991, 68th pct of 3y) · asset mgrs +30,141 (+18% OI, 4w -7,752, 96th pct of 3y)

### USDBRL  `USDBRL=X`  5.716 (2026-12-31)
**Move:** 1w +1.3% · 4w +1.0% (30th pct of 2y 4w moves) · 13w +9.5% · 52w range position 79% (lo 4.906 / hi 5.933)
**Drivers (recent corr):** ^VIX +0.72 [textbook] · HG=F -0.50 [textbook] · EWZ -0.78 [textbook] → **in charge: EWZ** (Brazil equities (local flows))
**Last 20 sessions decomposed (R² 0.60, n=60):** actual +1.0% = EWZ +1.1% · HG=F -0.0% · ^VIX -0.0% · unexplained -0.1%
**Positioning (CFTC BRAZILIAN REAL, 2026-12-28, + = long USDBRL):** lev funds -4,739 (-5% OI, 4w +20,115, 37th pct of 3y) · asset mgrs -30,606 (-33% OI, 4w -7,418, 63rd pct of 3y)

### USDZAR  `USDZAR=X`  17.98 (2026-12-31)
**Move:** 1w +1.1% · 4w +3.5% (84th pct of 2y 4w moves) · 13w +7.7% · 52w range position 100% (lo 15.71 / hi 17.98)
**Drivers (recent corr):** GC=F -0.48 [textbook] · ^VIX +0.61 [textbook] · HG=F -0.25 [weak] → **in charge: ^VIX** (Carry / risk)
**Last 20 sessions decomposed (R² 0.27, n=60):** actual +3.4% = GC=F +0.7% · ^VIX -0.1% · HG=F +0.0% · unexplained +2.8%
**Positioning (CFTC SO AFRICAN RAND, 2026-12-28, + = long USDZAR):** lev funds +533 (+3% OI, 4w +12,979, 67th pct of 3y) · asset mgrs -7,772 (-37% OI, 4w -4,437, 72nd pct of 3y)

### USDKRW  `USDKRW=X`  1,331 (2026-12-31)
**Move:** 1w -0.4% · 4w +1.1% (42nd pct of 2y 4w moves) · 13w -2.2% · 52w range position 8% (lo 1,312 / hi 1,552)
**Drivers (recent corr):** ^KS11 -0.27 [weak] · SOXX -0.15 [weak] · DX-Y.NYB +0.43 [textbook] → **in charge: DX-Y.NYB** (Broad dollar)
**Last 20 sessions decomposed (R² 0.13, n=60):** actual +1.1% = DX-Y.NYB +0.6% · SOXX +0.2% · ^KS11 +0.1% · unexplained +0.1%


## 5. CE3 FX

### EURCZK  `EURCZK=X`  24.49 (2026-12-31)
**Move:** 1w +0.2% · 4w +0.7% (87th pct of 2y 4w moves) · 13w +0.2% · 52w range position 91% (lo 24.07 / hi 24.53)
**Drivers (recent corr):** ^STOXX50E -0.29 [weak] · EURPLN=X +0.53 [textbook] → **in charge: EURPLN=X** (CE3 block)
**Last 20 sessions decomposed (R² 0.32, n=60):** actual +0.7% = EURPLN=X +0.1% · ^STOXX50E +0.0% · unexplained +0.7%

### EURPLN  `EURPLN=X`  4.444 (2026-12-31)
**Move:** 1w +0.4% · 4w +0.2% (26th pct of 2y 4w moves) · 13w +1.6% · 52w range position 88% (lo 4.197 / hi 4.478)
**Drivers (recent corr):** ^STOXX50E -0.51 [textbook] · ^VIX +0.41 [textbook] → **in charge: ^STOXX50E** (European risk)
**Last 20 sessions decomposed (R² 0.15, n=60):** actual +0.2% = ^STOXX50E -0.1% · ^VIX -0.0% · unexplained +0.4%


## 6. Equities

### S&P 500  `^GSPC`  7,331 (2026-12-31)
**Move:** 1w -1.3% · 4w -1.0% (22nd pct of 2y 4w moves) · 13w -4.4% · 52w range position 67% (lo 6,344 / hi 7,819)
**Drivers (recent corr):** US10Y +0.61 [INVERTED] · HYG_TLT +0.84 [textbook] · DX-Y.NYB -0.37 [textbook] · CL=F +0.32 [INVERTED, was textbook] · ^VIX -0.91 [textbook] → **in charge: ^VIX** (Vol)
**Last 20 sessions decomposed (R² 0.91, n=60):** actual -1.0% = ^VIX +0.7% · CL=F -0.2% · HYG_TLT +0.1% · DX-Y.NYB -0.1% · US10Y +0.0% · unexplained -1.5%
**Positioning (CFTC E-MINI S&P 500, 2026-12-28, + = long S&P 500):** lev funds -435,924 (-23% OI, 4w -187,564, 12th pct of 3y) · asset mgrs +939,191 (+50% OI, 4w +7,835, 56th pct of 3y)

### Nasdaq 100  `^NDX`  27,555 (2026-12-31)
**Move:** 1w -1.6% · 4w -0.2% (3rd pct of 2y 4w moves) · 13w -9.7% · 52w range position 56% (lo 22,953 / hi 31,224)
**Drivers (recent corr):** US10Y +0.56 [INVERTED] · SOXX +0.91 [textbook] · HYG_TLT +0.81 [textbook] · BTC-USD +0.42 [textbook] → **in charge: SOXX** (Semis / AI capex)
**Last 20 sessions decomposed (R² 0.92, n=60):** actual -0.2% = SOXX -2.7% · HYG_TLT +0.4% · BTC-USD -0.2% · US10Y +0.1% · unexplained +2.2%
**Positioning (CFTC NASDAQ MINI, 2026-12-28, + = long Nasdaq 100):** lev funds -9,491 (-4% OI, 4w +8,570, 84th pct of 3y) · asset mgrs +73,766 (+28% OI, 4w -8,648, 47th pct of 3y)

### Russell 2000  `^RUT`  2,645 (2026-12-31)
**Move:** 1w -2.1% · 4w -4.8% (66th pct of 2y 4w moves) · 13w -5.8% · 52w range position 35% (lo 2,414 / hi 3,068)
**Drivers (recent corr):** US2Y +0.46 [INVERTED] · HYG_TLT +0.69 [textbook] · ^GSPC +0.92 [textbook] → **in charge: ^GSPC** (Beta)
**Last 20 sessions decomposed (R² 0.85, n=60):** actual -4.9% = ^GSPC -1.0% · US2Y +0.3% · HYG_TLT -0.0% · unexplained -4.1%

### Euro Stoxx 50  `^STOXX50E`  6,311 (2026-12-31)
**Move:** 1w +1.1% · 4w +1.5% (28th pct of 2y 4w moves) · 13w +2.2% · 52w range position 77% (lo 5,501 / hi 6,551)
**Drivers (recent corr):** FR_DE (missing) · ^GSPC +0.67 [textbook] · BZ=F +0.16 [weak] · EURUSD=X +0.50 [INVERTED] → **in charge: ^GSPC** (US lead)
**Last 20 sessions decomposed (R² 0.46, n=60):** actual +1.4% = ^GSPC -0.5% · BZ=F +0.5% · EURUSD=X +0.1% · unexplained +1.4%

### CAC 40  `^FCHI`  8,405 (2026-12-31)
**Move:** 1w +0.3% · 4w +0.5% (10th pct of 2y 4w moves) · 13w +7.3% · 52w range position 70% (lo 7,666 / hi 8,726)
**Drivers (recent corr):** FR_DE (missing) · ^STOXX50E +0.92 [textbook] → **in charge: ^STOXX50E** (European block)
**Last 20 sessions decomposed (R² 0.83, n=60):** actual +0.5% = ^STOXX50E +1.0% · unexplained -0.6%

### DAX  `^GDAXI`  26,585 (2026-12-31)
**Move:** 1w +1.1% · 4w +3.0% (57th pct of 2y 4w moves) · 13w +6.6% · 52w range position 96% (lo 22,301 / hi 26,772)
**Drivers (recent corr):** DE10Y +0.55 [INVERTED] · ^GSPC +0.51 [textbook] → **in charge: DE10Y** (Bund yields)
**Last 20 sessions decomposed (R² 0.41, n=60):** actual +2.9% = ^GSPC -0.4% · DE10Y +0.3% · unexplained +3.1%

### FTSE 100  `^FTSE`  10,949 (2026-12-31)
**Move:** 1w +0.1% · 4w +0.2% (5th pct of 2y 4w moves) · 13w +5.0% · 52w range position 97% (lo 9,894 / hi 10,978)
**Drivers (recent corr):** BZ=F +0.16 [weak] · GBPUSD=X +0.42 [INVERTED] · GB10Y +0.47 [INVERTED, was textbook] → **in charge: GB10Y** (Gilts)
**Last 20 sessions decomposed (R² 0.04, n=53):** actual +3.2% = GBPUSD=X -0.9% · BZ=F -0.1% · GB10Y +0.0% · unexplained +4.1%

### Nikkei 225  `^N225`  61,060 (2026-12-31)
**Move:** 1w +0.7% · 4w -0.9% (8th pct of 2y 4w moves) · 13w -11.5% · 52w range position 49% (lo 50,339 / hi 72,366)
**Drivers (recent corr):** USDJPY=X -0.19 [weak] · ^NDX +0.56 [textbook] · SOXX +0.51 [textbook] → **in charge: ^NDX** (US tech lead (prior US day))
**Last 20 sessions decomposed (R² 0.37, n=60):** actual -0.9% = USDJPY=X -0.6% · SOXX -0.3% · ^NDX +0.2% · unexplained -0.2%

### KOSPI  `^KS11`  5,178 (2026-12-31)
**Move:** 1w -1.3% · 4w -6.2% (47th pct of 2y 4w moves) · 13w -25.7% · 52w range position 20% (lo 4,214 / hi 9,115)
**Drivers (recent corr):** SOXX +0.20 [weak] · ^NDX +0.31 [textbook] → **in charge: ^NDX** (US tech (prior US day))
**Last 20 sessions decomposed (R² 0.25, n=60):** actual -6.4% = SOXX -0.8% · ^NDX +0.0% · unexplained -5.5%

### Hang Seng  `^HSI`  22,677 (2026-12-31)
**Move:** 1w -0.1% · 4w +0.6% (10th pct of 2y 4w moves) · 13w -7.9% · 52w range position 13% (lo 21,873 / hi 27,968)
**Drivers (recent corr):** ^NDX +0.10 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.00, n=60):** actual +0.6% = ^NDX +0.0% · unexplained +0.6%

### ASX 200  `^AXJO`  8,977 (2026-12-31)
**Move:** 1w -0.6% · 4w -1.6% (36th pct of 2y 4w moves) · 13w +4.2% · 52w range position 67% (lo 8,366 / hi 9,272)
**Drivers (recent corr):** HG=F +0.17 [weak] · ^GSPC +0.72 [textbook] → **in charge: ^GSPC** (US lead (prior US day))
**Last 20 sessions decomposed (R² 0.42, n=60):** actual -1.6% = ^GSPC -0.3% · HG=F -0.1% · unexplained -1.2%


## 7. Rates

### US 2y  `US2Y`  4.87% (2026-12-31)
**Move:** 1w +1bp · 4w -5bp (26th pct of 2y 4w moves) · 13w -14bp · 52w range position 86% (lo 3.512 / hi 5.089)
**Drivers (recent corr):** CL=F +0.55 [textbook] · ^GSPC +0.64 [textbook] → **in charge: ^GSPC** (Risk-on = fewer cuts / more hikes)
**Last 20 sessions decomposed (R² 0.27, n=60):** actual -5bp = CL=F -2bp · ^GSPC -2bp · unexplained -1bp
**Positioning (CFTC UST 2Y NOTE, 2026-12-28, + = long US 2y):** lev funds +1,184,200 (+30% OI, 4w +9,781, 4th pct of 3y) · asset mgrs -1,635,621 (-41% OI, 4w -16,345, 82nd pct of 3y)

### US 10y  `US10Y`  5.06% (2026-12-31)
**Move:** 1w +3bp · 4w -2bp (10th pct of 2y 4w moves) · 13w -18bp · 52w range position 81% (lo 3.962 / hi 5.311)
**Drivers (recent corr):** CL=F +0.57 [textbook] · ^NDX +0.56 [INVERTED] · T10YIE (missing) · DE10Y +0.77 [textbook] → **in charge: DE10Y** (Global duration)
**Last 20 sessions decomposed (R² 0.37, n=60):** actual -2bp = CL=F -3bp · DE10Y +2bp · ^NDX -0bp · unexplained -1bp
**Positioning (CFTC UST 10Y NOTE, 2026-12-28, + = long US 10y):** lev funds +2,696,935 (+43% OI, 4w +228,471, 100th pct of 3y) · asset mgrs -3,256,758 (-52% OI, 4w -9,783, 2nd pct of 3y)

### US 30y  `US30Y`  5.47% (2026-12-31)
**Move:** 1w +4bp · 4w +5bp (26th pct of 2y 4w moves) · 13w -13bp · 52w range position 81% (lo 4.633 / hi 5.665)
**Drivers (recent corr):** US2Y +0.94 [textbook] · T10YIE (missing) → **in charge: US2Y** (Front end)
**Last 20 sessions decomposed (R² 0.83, n=60):** actual +5bp = US2Y -4bp · unexplained +9bp
**Positioning (CFTC UST BOND, 2026-12-28, + = long US 30y):** lev funds +131,589 (+7% OI, 4w +29,028, 3rd pct of 3y) · asset mgrs -259,232 (-14% OI, 4w +68,908, 100th pct of 3y)

### Bund 10y  `DE10Y`  3.35% (2026-12-31)
**Move:** 1w +5bp · 4w +3bp (19th pct of 2y 4w moves) · 13w -27bp · 52w range position 68% (lo 2.69 / hi 3.66)
**Drivers (recent corr):** US10Y +0.77 [textbook] · BZ=F +0.51 [textbook] · FR_DE (missing) → **in charge: US10Y** (US spillover)
**Last 20 sessions decomposed (R² 0.17, n=60):** actual +3bp = US10Y -0bp · BZ=F -0bp · unexplained +3bp

### Gilt 10y  `GB10Y`  5.04% (2026-12-22)
**Move:** 1w +6bp · 4w -14bp (59th pct of 2y 4w moves) · 13w -17bp · 52w range position 61% (lo 4.352 / hi 5.478)
**Drivers (recent corr):** US10Y +0.68 [textbook] · GBPUSD=X +0.12 [weak] → **in charge: US10Y** (US spillover)
**Last 20 sessions decomposed (R² 0.52, n=53):** actual -14bp = US10Y +6bp · GBPUSD=X -1bp · unexplained -19bp

### JGB 10y  `JP10Y`  2.77% (2026-12-30)
**Move:** 1w -1bp · 4w -2bp (8th pct of 2y 4w moves) · 13w -29bp · 52w range position 67% (lo 2.066 / hi 3.111)
**Drivers (recent corr):** US10Y +0.44 [textbook] · USDJPY=X -0.08 [weak] → **in charge: US10Y** (Global duration)
**Last 20 sessions decomposed (R² 0.39, n=59):** actual -2bp = USDJPY=X +4bp · US10Y +0bp · unexplained -7bp

### Canada 10y  `CA10Y`  3.74% (2026-12-31)
**Move:** 1w +4bp · 4w -10bp (41st pct of 2y 4w moves) · 13w -20bp · 52w range position 71% (lo 3.13 / hi 3.99)
**Drivers (recent corr):** US10Y +0.84 [textbook] · CL=F +0.27 [weak] → **in charge: US10Y** (US spillover)
**Last 20 sessions decomposed (R² 0.72, n=60):** actual -10bp = US10Y -1bp · CL=F -1bp · unexplained -7bp

### French spread (proxy)
_no data_


## 8. Commodities

### WTI crude  `CL=F`  78.49 (2026-12-31)
**Move:** 1w -3.0% · 4w -7.0% (58th pct of 2y 4w moves) · 13w -13.9% · 52w range position 40% (lo 55.99 / hi 112.9)
**Drivers (recent corr):** XLE +0.68 [textbook] · ^GSPC +0.32 [textbook, was INVERTED] · HG=F +0.36 [textbook] · DX-Y.NYB +0.07 [weak] → **in charge: XLE** (Energy equities (do they believe the move?))
**Last 20 sessions decomposed (R² 0.36, n=60):** actual -7.2% = DX-Y.NYB -0.7% · ^GSPC +0.5% · XLE -0.2% · HG=F +0.2% · unexplained -7.0%
**Positioning (CFTC WTI-PHYSICAL, 2026-12-28, + = long WTI crude):** managed money -853 (-0% OI, 4w -12,815, 6th pct of 3y) · producers +395,202 (+21% OI, 4w +6,516, 99th pct of 3y)

### Gold  `GC=F`  3,542 (2026-12-31)
**Move:** 1w -2.9% · 4w -6.1% (61st pct of 2y 4w moves) · 13w -14.9% · 52w range position 1% (lo 3,515 / hi 5,318)
**Drivers (recent corr):** DFII10 (missing) · DX-Y.NYB -0.80 [textbook] · SI=F +0.90 [textbook] · BTC-USD +0.11 [weak] → **in charge: SI=F** (Precious block)
**Last 20 sessions decomposed (R² 0.83, n=60):** actual -6.3% = SI=F -6.0% · DX-Y.NYB -0.8% · BTC-USD +0.0% · unexplained +0.5%
**Positioning (CFTC GOLD, 2026-12-28, + = long Gold):** managed money +104,473 (+28% OI, 4w +12,179, 25th pct of 3y) · producers +905 (+0% OI, 4w +1,450, 100th pct of 3y)

### Silver  `SI=F`  40.66 (2026-12-31)
**Move:** 1w -4.2% · 4w -11.5% (64th pct of 2y 4w moves) · 13w -32.2% · 52w range position 1% (lo 40.05 / hi 115.1)
**Drivers (recent corr):** GC=F +0.90 [textbook] · HG=F +0.71 [textbook] → **in charge: GC=F** (Gold)
**Last 20 sessions decomposed (R² 0.87, n=60):** actual -12.2% = GC=F -8.5% · HG=F -0.7% · unexplained -2.9%
**Positioning (CFTC SILVER, 2026-12-28, + = long Silver):** managed money -3,827 (-3% OI, 4w -2,690, 3rd pct of 3y) · producers -9,989 (-9% OI, 4w +1,225, 99th pct of 3y)

### Copper  `HG=F`  5.527 (2026-12-31)
**Move:** 1w +1.3% · 4w -1.6% (17th pct of 2y 4w moves) · 13w -14.9% · 52w range position 19% (lo 5.222 / hi 6.804)
**Drivers (recent corr):** ^GSPC +0.56 [textbook] → **in charge: ^GSPC** (Global growth)
**Last 20 sessions decomposed (R² 0.25, n=60):** actual -1.6% = ^GSPC -0.6% · unexplained -1.0%
**Positioning (CFTC COPPER- #1, 2026-12-28, + = long Copper):** managed money +29,568 (+10% OI, 4w +11,227, 43rd pct of 3y) · producers -22,154 (-7% OI, 4w +6,393, 96th pct of 3y)

### Nat gas (US)  `NG=F`  2.763 (2026-12-31)
**Move:** 1w -19.8% · 4w -24.5% (91st pct of 2y 4w moves) · 13w -9.0% · 52w range position 5% (lo 2.523 / hi 7.46)
**Drivers (recent corr):** CL=F +0.04 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.00, n=60):** actual -28.1% = CL=F -0.3% · unexplained -27.8%
**Positioning (CFTC NAT GAS NYME, 2026-12-28, + = long Nat gas (US)):** managed money -226,762 (-15% OI, 4w +23,887, 3rd pct of 3y) · producers +18,872 (+1% OI, 4w -1,766, 94th pct of 3y)


## 9. Crypto

### Bitcoin  `BTC-USD`  50,908 (2026-12-31)
**Move:** 1w +3.5% · 4w -3.5% (29th pct of 2y 4w moves) · 13w -40.0% · 52w range position 13% (lo 43,989 / hi 96,929)
**Drivers (recent corr):** ^NDX +0.42 [textbook] · DX-Y.NYB -0.31 [textbook] · GC=F +0.11 [weak] → **in charge: ^NDX** (Tech / speculation)
**Last 20 sessions decomposed (R² 0.24, n=60):** actual -3.6% = DX-Y.NYB -4.9% · GC=F +1.1% · ^NDX -0.2% · unexplained +0.4%
**Positioning (CFTC BITCOIN, 2026-12-28, + = long Bitcoin):** lev funds -4,845 (-30% OI, 4w -3,977, 95th pct of 3y) · asset mgrs +1,238 (+8% OI, 4w +275, 2nd pct of 3y)


# Market Review Data Pack: 2026-12-25

Fetched 2026-12-25T02:45:49+00:00. Descriptive numbers for the weekly review (read with `education/market_reviews/PLAYBOOK.md`). Correlations are of daily moves: last 20 sessions vs the 60 before. They are noisy; a flip is a question, not a signal.

**Data notes:** fred DGS2: The read operation timed out · fred DFII10: The read operation timed out · fred T10YIE: The read operation timed out · fred BAMLH0A0HYM2: The read operation timed out · fred BAMLC0A0CM: The read operation timed out · calendar 2026-12-26: The read operation timed out · calendar 2026-12-27: The read operation timed out · calendar 2026-12-28: The read operation timed out · calendar 2026-12-29: The read operation timed out · calendar 2026-12-30: The read operation timed out · calendar 2026-12-31: The read operation timed out · calendar 2027-01-01: The read operation timed out · FRED DGS2 missing: US 2y = US 5y stand-in for this run · No local OAT/Bund futures: French spread proxy unavailable

## 1. Regime gauges: which story is the market trading?

| Pair | Recent | Before | Textbook sign | Status | What it means |
|---|---|---|---|---|---|
| CL=F vs US10Y | +0.69 | -0.01 | + | textbook | Oil vs yields: + = oil is an inflation story; - = oil is a growth tax (2008-style) |
| ^NDX vs US10Y | +0.53 | +0.34 | − | INVERTED | Stocks vs yields: - = rates drive stocks; + = growth scare, bonds hedge stocks |
| HYG_TLT vs ^NDX | +0.76 | +0.41 | + | textbook | Credit vs tech: high + = credit and equities are one trade (credit stress leading) |
| DX-Y.NYB vs ^GSPC | -0.31 | +0.08 | − | textbook | Dollar vs stocks: - = safe-haven dollar; ~0/+ = "sell America" or liquidity dash |
| AUDUSD=X vs ^NDX | +0.56 | +0.28 | + | textbook | Aussie vs tech: near 0 = AUD trading commodities not risk |
| BTC-USD vs ^NDX | +0.33 | +0.65 | + | textbook | Bitcoin vs tech: high = one liquidity complex |
| XLE vs CL=F | +0.72 | +0.33 | + | textbook | Energy stocks vs oil: falling = equity investors fade the oil move |
| USDJPY=X vs US10Y | +0.26 | +0.33 | + | weak | Yen vs yields: high = yen is a pure rates trade |

Equity vol vs bond vol: VIX 14.8 (1y pct 6) · MOVE 83 (1y pct 67). When bond vol leads equity vol, the stress is in rates/credit first.

## 2. G10 FX

### EURUSD  `EURUSD=X`  1.071 (2026-12-25)
**Move:** 1w -0.2% · 4w -2.4% (82nd pct of 2y 4w moves) · 13w -5.9% · 52w range position 3% (lo 1.067 / hi 1.202)
**Drivers (recent corr):** US_EA2 -0.43 [textbook] · US_DE10 -0.23 [weak] · FR_DE (missing) · ^STOXX50E +0.43 [textbook] · BZ=F -0.17 [weak] → **in charge: US_EA2** (US-euro 2y rate gap: wider = USD-positive)
**Last 20 sessions decomposed (R² 0.09, n=60):** actual -2.4% = US_EA2 -0.3% · US_DE10 +0.2% · ^STOXX50E +0.1% · BZ=F +0.0% · unexplained -2.4%
**Positioning (CFTC EURO FX, 2026-12-21, + = long EURUSD):** lev funds -80,125 (-9% OI, 4w -17,424, 1st pct of 3y) · asset mgrs +247,123 (+29% OI, 4w +58,886, 31st pct of 3y)

### USDJPY  `USDJPY=X`  161.9 (2026-12-25)
**Move:** 1w +0.2% · 4w +1.6% (60th pct of 2y 4w moves) · 13w +1.9% · 52w range position 83% (lo 152.5 / hi 163.9)
**Drivers (recent corr):** US10Y +0.26 [weak] · US_JP10 +0.53 [textbook] · ^NDX +0.01 [weak] · ^VIX -0.02 [weak] → **in charge: US_JP10** (US-Japan 10y gap)
**Last 20 sessions decomposed (R² 0.20, n=60):** actual +1.6% = US10Y +0.2% · ^VIX +0.1% · ^NDX -0.1% · US_JP10 +0.0% · unexplained +1.4%
**Positioning (CFTC JAPANESE YEN, 2026-12-21, + = long USDJPY):** lev funds +18,220 (+5% OI, 4w -7,292, 27th pct of 3y) · asset mgrs +28,439 (+8% OI, 4w +81,486, 70th pct of 3y)

### GBPUSD  `GBPUSD=X`  1.278 (2026-12-25)
**Move:** 1w -0.1% · 4w -2.5% (87th pct of 2y 4w moves) · 13w -3.2% · 52w range position 3% (lo 1.275 / hi 1.383)
**Drivers (recent corr):** US_GB10 -0.18 [weak] · GB10Y +0.02 [weak] · ^GSPC +0.37 [textbook] · EURUSD=X +0.92 [textbook] → **in charge: EURUSD=X** (European block move)
**Last 20 sessions decomposed (R² 0.79, n=57):** actual -2.4% = EURUSD=X -1.9% · US_GB10 -0.3% · GB10Y +0.1% · ^GSPC +0.1% · unexplained -0.3%
**Positioning (CFTC BRITISH POUND, 2026-12-21, + = long GBPUSD):** lev funds -1,667 (-1% OI, 4w -22,360, 4th pct of 3y) · asset mgrs -35,780 (-14% OI, 4w +58,805, 72nd pct of 3y)

### USDCAD  `USDCAD=X`  1.434 (2026-12-25)
**Move:** 1w -0.7% · 4w +0.6% (30th pct of 2y 4w moves) · 13w +1.4% · 52w range position 85% (lo 1.349 / hi 1.448)
**Drivers (recent corr):** CL=F -0.19 [weak] · US_CA2 +0.46 [textbook] · ^GSPC -0.43 [textbook] → **in charge: US_CA2** (US-Canada 2y rate gap)
**Last 20 sessions decomposed (R² 0.22, n=60):** actual +0.6% = US_CA2 +0.4% · ^GSPC -0.1% · CL=F +0.0% · unexplained +0.3%
**Positioning (CFTC CANADIAN DOLLAR, 2026-12-21, + = long USDCAD):** lev funds +52,897 (+17% OI, 4w -11,459, 47th pct of 3y) · asset mgrs +98,872 (+31% OI, 4w +70,753, 74th pct of 3y)

### AUDUSD  `AUDUSD=X`  0.6519 (2026-12-25)
**Move:** 1w +1.1% · 4w -1.8% (63rd pct of 2y 4w moves) · 13w -7.0% · 52w range position 15% (lo 0.6392 / hi 0.7255)
**Drivers (recent corr):** HG=F +0.72 [textbook] · ^NDX +0.56 [textbook] · GC=F +0.37 [textbook] → **in charge: HG=F** (Copper: China / metals demand)
**Last 20 sessions decomposed (R² 0.19, n=60):** actual -1.8% = ^NDX +0.3% · GC=F -0.0% · HG=F -0.0% · unexplained -2.0%
**Positioning (CFTC AUSTRALIAN DOLLAR, 2026-12-21, + = long AUDUSD):** lev funds +21,363 (+7% OI, 4w +11,742, 68th pct of 3y) · asset mgrs -79,864 (-26% OI, 4w +57,696, 14th pct of 3y)

### NZDUSD  `NZDUSD=X`  0.5391 (2026-12-25)
**Move:** 1w +0.8% · 4w -1.5% (48th pct of 2y 4w moves) · 13w -4.7% · 52w range position 10% (lo 0.5316 / hi 0.6076)
**Drivers (recent corr):** AUDUSD=X +0.79 [textbook] · ^GSPC +0.37 [textbook] · US2Y -0.09 [weak] → **in charge: AUDUSD=X** (Antipodean block)
**Last 20 sessions decomposed (R² 0.47, n=60):** actual -1.5% = AUDUSD=X -1.2% · US2Y -0.2% · ^GSPC +0.0% · unexplained -0.2%
**Positioning (CFTC NZ DOLLAR, 2026-12-21, + = long NZDUSD):** lev funds -20,052 (-15% OI, 4w -1,045, 14th pct of 3y) · asset mgrs -36,411 (-28% OI, 4w +13,945, 35th pct of 3y)

### USDCHF  `USDCHF=X`  0.8626 (2026-12-25)
**Move:** 1w -0.5% · 4w +3.4% (90th pct of 2y 4w moves) · 13w +4.2% · 52w range position 91% (lo 0.7632 / hi 0.8726)
**Drivers (recent corr):** US10Y +0.11 [weak] · ^VIX +0.38 [INVERTED] · GC=F -0.32 [textbook] → **in charge: ^VIX** (Safe haven: CHF up in stress)
**Last 20 sessions decomposed (R² 0.15, n=60):** actual +3.3% = US10Y +0.3% · ^VIX -0.2% · GC=F -0.0% · unexplained +3.2%
**Positioning (CFTC SWISS FRANC, 2026-12-21, + = long USDCHF):** lev funds +13,175 (+13% OI, 4w +1,120, 79th pct of 3y) · asset mgrs +29,092 (+29% OI, 4w +14,465, 43rd pct of 3y)


## 3. G10 crosses

### AUDNZD  `AUDNZD=X`  1.207 (2026-12-25)
**Move:** 1w +0.1% · 4w -0.5% (27th pct of 2y 4w moves) · 13w -2.5% · 52w range position 56% (lo 1.149 / hi 1.254)
**Drivers (recent corr):** HG=F +0.37 [textbook] · ^AXJO +0.27 [weak] → **in charge: HG=F** (Metals (AUD) vs dairy (NZD))
**Last 20 sessions decomposed (R² 0.06, n=60):** actual -0.5% = ^AXJO +0.0% · HG=F -0.0% · unexplained -0.5%

### EURGBP  `EURGBP=X`  0.837 (2026-12-25)
**Move:** 1w -0.2% · 4w +0.0% (1st pct of 2y 4w moves) · 13w -2.8% · 52w range position 11% (lo 0.8324 / hi 0.8748)
**Drivers (recent corr):** GB10Y +0.07 [weak] · FR_DE (missing) → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.00, n=57):** actual +0.0% = GB10Y +0.0% · unexplained +0.0%

### EURCHF  `EURCHF=X`  0.9231 (2026-12-25)
**Move:** 1w -0.8% · 4w +0.8% (59th pct of 2y 4w moves) · 13w -2.0% · 52w range position 47% (lo 0.9023 / hi 0.9466)
**Drivers (recent corr):** ^STOXX50E -0.26 [weak] · FR_DE (missing) · ^VIX +0.21 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.01, n=60):** actual +0.8% = ^STOXX50E +0.1% · ^VIX -0.1% · unexplained +0.8%


## 4. EM FX

### USDMXN  `USDMXN=X`  19.82 (2026-12-25)
**Move:** 1w -0.5% · 4w +0.6% (21st pct of 2y 4w moves) · 13w +11.7% · 52w range position 94% (lo 16.89 / hi 20)
**Drivers (recent corr):** ^VIX +0.44 [textbook] · ^GSPC -0.39 [textbook] · CL=F -0.19 [weak] · USDBRL=X +0.62 [textbook] → **in charge: USDBRL=X** (LatAm carry block)
**Last 20 sessions decomposed (R² 0.18, n=60):** actual +0.6% = ^VIX +1.0% · ^GSPC -0.5% · CL=F -0.2% · USDBRL=X -0.0% · unexplained +0.3%
**Positioning (CFTC MEXICAN PESO, 2026-12-21, + = long USDMXN):** lev funds -4,853 (-3% OI, 4w +54,300, 72nd pct of 3y) · asset mgrs +21,471 (+13% OI, 4w -16,422, 93rd pct of 3y)

### USDBRL  `USDBRL=X`  5.642 (2026-12-25)
**Move:** 1w -0.4% · 4w -0.1% (2nd pct of 2y 4w moves) · 13w +8.7% · 52w range position 72% (lo 4.906 / hi 5.933)
**Drivers (recent corr):** ^VIX +0.60 [textbook] · HG=F -0.40 [textbook] · EWZ -0.78 [textbook] → **in charge: EWZ** (Brazil equities (local flows))
**Last 20 sessions decomposed (R² 0.67, n=60):** actual -0.1% = EWZ +2.4% · ^VIX -0.0% · HG=F +0.0% · unexplained -2.6%
**Positioning (CFTC BRAZILIAN REAL, 2026-12-21, + = long USDBRL):** lev funds -13,332 (-16% OI, 4w +11,522, 16th pct of 3y) · asset mgrs -26,053 (-31% OI, 4w -2,865, 65th pct of 3y)

### USDZAR  `USDZAR=X`  17.73 (2026-12-25)
**Move:** 1w +0.4% · 4w +1.2% (37th pct of 2y 4w moves) · 13w +7.9% · 52w range position 97% (lo 15.71 / hi 17.79)
**Drivers (recent corr):** GC=F -0.48 [textbook] · ^VIX +0.55 [textbook] · HG=F -0.30 [weak] → **in charge: ^VIX** (Carry / risk)
**Last 20 sessions decomposed (R² 0.26, n=60):** actual +1.2% = ^VIX -0.4% · GC=F -0.0% · HG=F +0.0% · unexplained +1.6%
**Positioning (CFTC SO AFRICAN RAND, 2026-12-21, + = long USDZAR):** lev funds +548 (+3% OI, 4w +12,994, 68th pct of 3y) · asset mgrs -7,966 (-38% OI, 4w -4,631, 72nd pct of 3y)

### USDKRW  `USDKRW=X`  1,333 (2026-12-25)
**Move:** 1w -0.4% · 4w -0.8% (30th pct of 2y 4w moves) · 13w -2.5% · 52w range position 9% (lo 1,312 / hi 1,552)
**Drivers (recent corr):** ^KS11 -0.50 [textbook] · SOXX -0.24 [weak] · DX-Y.NYB +0.31 [textbook] → **in charge: ^KS11** (KOSPI (chip exporters))
**Last 20 sessions decomposed (R² 0.14, n=60):** actual -0.8% = DX-Y.NYB +0.8% · SOXX -0.2% · ^KS11 -0.1% · unexplained -1.3%


## 5. CE3 FX

### EURCZK  `EURCZK=X`  24.42 (2026-12-25)
**Move:** 1w -0.3% · 4w +0.1% (13th pct of 2y 4w moves) · 13w +0.1% · 52w range position 75% (lo 24.07 / hi 24.53)
**Drivers (recent corr):** ^STOXX50E -0.40 [textbook] · EURPLN=X +0.64 [textbook] → **in charge: EURPLN=X** (CE3 block)
**Last 20 sessions decomposed (R² 0.33, n=60):** actual +0.1% = EURPLN=X -0.3% · ^STOXX50E +0.0% · unexplained +0.4%

### EURPLN  `EURPLN=X`  4.413 (2026-12-25)
**Move:** 1w -0.7% · 4w -1.4% (88th pct of 2y 4w moves) · 13w +0.8% · 52w range position 77% (lo 4.197 / hi 4.478)
**Drivers (recent corr):** ^STOXX50E -0.57 [textbook] · ^VIX +0.46 [textbook] → **in charge: ^STOXX50E** (European risk)
**Last 20 sessions decomposed (R² 0.15, n=60):** actual -1.4% = ^VIX -0.2% · ^STOXX50E -0.2% · unexplained -1.0%


## 6. Equities

### S&P 500  `^GSPC`  7,431 (2026-12-25)
**Move:** 1w +1.8% · 4w +1.8% (37th pct of 2y 4w moves) · 13w -4.0% · 52w range position 74% (lo 6,344 / hi 7,819)
**Drivers (recent corr):** US10Y +0.55 [INVERTED] · HYG_TLT +0.79 [textbook] · DX-Y.NYB -0.31 [textbook] · CL=F +0.32 [INVERTED, was textbook] · ^VIX -0.90 [textbook] → **in charge: ^VIX** (Vol)
**Last 20 sessions decomposed (R² 0.91, n=60):** actual +1.8% = ^VIX +3.9% · HYG_TLT +0.6% · US10Y -0.2% · CL=F -0.1% · DX-Y.NYB -0.1% · unexplained -2.4%
**Positioning (CFTC E-MINI S&P 500, 2026-12-21, + = long S&P 500):** lev funds -376,183 (-20% OI, 4w -127,823, 33rd pct of 3y) · asset mgrs +899,685 (+48% OI, 4w -31,671, 26th pct of 3y)

### Nasdaq 100  `^NDX`  28,004 (2026-12-25)
**Move:** 1w +0.6% · 4w +4.8% (66th pct of 2y 4w moves) · 13w -8.5% · 52w range position 61% (lo 22,953 / hi 31,224)
**Drivers (recent corr):** US10Y +0.53 [INVERTED] · SOXX +0.91 [textbook] · HYG_TLT +0.76 [textbook] · BTC-USD +0.33 [textbook] → **in charge: SOXX** (Semis / AI capex)
**Last 20 sessions decomposed (R² 0.92, n=60):** actual +4.7% = SOXX +2.2% · HYG_TLT +1.1% · BTC-USD -1.1% · US10Y -0.6% · unexplained +2.9%
**Positioning (CFTC NASDAQ MINI, 2026-12-21, + = long Nasdaq 100):** lev funds -9,957 (-4% OI, 4w +8,104, 84th pct of 3y) · asset mgrs +72,801 (+28% OI, 4w -9,613, 44th pct of 3y)

### Russell 2000  `^RUT`  2,701 (2026-12-25)
**Move:** 1w +0.5% · 4w -1.8% (23rd pct of 2y 4w moves) · 13w -4.8% · 52w range position 44% (lo 2,414 / hi 3,068)
**Drivers (recent corr):** US2Y +0.45 [INVERTED] · HYG_TLT +0.69 [textbook] · ^GSPC +0.91 [textbook] → **in charge: ^GSPC** (Beta)
**Last 20 sessions decomposed (R² 0.83, n=60):** actual -1.8% = ^GSPC +1.8% · US2Y -0.4% · HYG_TLT -0.2% · unexplained -2.9%

### Euro Stoxx 50  `^STOXX50E`  6,257 (2026-12-25)
**Move:** 1w +2.2% · 4w +2.8% (53rd pct of 2y 4w moves) · 13w -0.7% · 52w range position 72% (lo 5,501 / hi 6,551)
**Drivers (recent corr):** FR_DE (missing) · ^GSPC +0.68 [textbook] · BZ=F +0.18 [weak] · EURUSD=X +0.43 [INVERTED] → **in charge: ^GSPC** (US lead)
**Last 20 sessions decomposed (R² 0.46, n=60):** actual +2.7% = ^GSPC +0.9% · BZ=F +0.5% · EURUSD=X -0.0% · unexplained +1.4%

### CAC 40  `^FCHI`  8,382 (2026-12-25)
**Move:** 1w +2.8% · 4w +2.8% (54th pct of 2y 4w moves) · 13w +3.8% · 52w range position 68% (lo 7,666 / hi 8,726)
**Drivers (recent corr):** FR_DE (missing) · ^STOXX50E +0.93 [textbook] → **in charge: ^STOXX50E** (European block)
**Last 20 sessions decomposed (R² 0.82, n=60):** actual +2.7% = ^STOXX50E +2.0% · unexplained +0.7%

### DAX  `^GDAXI`  26,306 (2026-12-25)
**Move:** 1w +3.3% · 4w +3.4% (62nd pct of 2y 4w moves) · 13w +3.5% · 52w range position 90% (lo 22,301 / hi 26,772)
**Drivers (recent corr):** DE10Y +0.58 [INVERTED] · ^GSPC +0.51 [textbook] → **in charge: DE10Y** (Bund yields)
**Last 20 sessions decomposed (R² 0.38, n=60):** actual +3.3% = ^GSPC +0.7% · DE10Y -0.2% · unexplained +2.8%

### FTSE 100  `^FTSE`  10,938 (2026-12-25)
**Move:** 1w +2.4% · 4w +2.2% (54th pct of 2y 4w moves) · 13w +2.3% · 52w range position 96% (lo 9,866 / hi 10,978)
**Drivers (recent corr):** BZ=F +0.15 [weak] · GBPUSD=X +0.40 [INVERTED] · GB10Y +0.48 [INVERTED, was textbook] → **in charge: GB10Y** (Gilts)
**Last 20 sessions decomposed (R² 0.05, n=57):** actual +3.2% = GBPUSD=X -1.0% · BZ=F -0.1% · GB10Y +0.1% · unexplained +4.2%

### Nikkei 225  `^N225`  60,316 (2026-12-25)
**Move:** 1w -0.3% · 4w +2.7% (28th pct of 2y 4w moves) · 13w -9.1% · 52w range position 45% (lo 50,339 / hi 72,366)
**Drivers (recent corr):** USDJPY=X -0.26 [weak] · ^NDX +0.60 [textbook] · SOXX +0.51 [textbook] → **in charge: ^NDX** (US tech lead (prior US day))
**Last 20 sessions decomposed (R² 0.38, n=60):** actual +2.7% = ^NDX +2.4% · SOXX +1.2% · USDJPY=X -1.2% · unexplained +0.2%

### KOSPI  `^KS11`  5,246 (2026-12-25)
**Move:** 1w +1.9% · 4w +6.7% (49th pct of 2y 4w moves) · 13w -25.9% · 52w range position 22% (lo 4,130 / hi 9,115)
**Drivers (recent corr):** SOXX +0.26 [weak] · ^NDX +0.40 [textbook] → **in charge: ^NDX** (US tech (prior US day))
**Last 20 sessions decomposed (R² 0.25, n=60):** actual +6.5% = SOXX +3.6% · ^NDX -0.1% · unexplained +3.0%

### Hang Seng  `^HSI`  22,697 (2026-12-25)
**Move:** 1w +3.1% · 4w +0.0% (1st pct of 2y 4w moves) · 13w -7.4% · 52w range position 14% (lo 21,873 / hi 27,968)
**Drivers (recent corr):** ^NDX +0.16 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.00, n=60):** actual +0.0% = ^NDX +0.2% · unexplained -0.2%

### ASX 200  `^AXJO`  9,027 (2026-12-25)
**Move:** 1w +2.7% · 4w +2.2% (50th pct of 2y 4w moves) · 13w +4.2% · 52w range position 73% (lo 8,366 / hi 9,272)
**Drivers (recent corr):** HG=F +0.44 [textbook] · ^GSPC +0.75 [textbook] → **in charge: ^GSPC** (US lead (prior US day))
**Last 20 sessions decomposed (R² 0.44, n=60):** actual +2.2% = ^GSPC +1.0% · HG=F +0.4% · unexplained +0.8%


## 7. Rates

### US 2y  `US2Y`  4.86% (2026-12-25)
**Move:** 1w +4bp · 4w +12bp (47th pct of 2y 4w moves) · 13w -14bp · 52w range position 86% (lo 3.512 / hi 5.089)
**Drivers (recent corr):** CL=F +0.67 [textbook] · ^GSPC +0.58 [textbook] → **in charge: CL=F** (Oil -> headline inflation -> Fed (flips - in a growth scare))
**Last 20 sessions decomposed (R² 0.27, n=60):** actual +12bp = ^GSPC +4bp · CL=F -1bp · unexplained +9bp
**Positioning (CFTC UST 2Y NOTE, 2026-12-21, + = long US 2y):** lev funds +1,176,027 (+30% OI, 4w +1,608, 4th pct of 3y) · asset mgrs -1,593,643 (-40% OI, 4w +25,633, 87th pct of 3y)

### US 10y  `US10Y`  5.03% (2026-12-25)
**Move:** 1w +5bp · 4w +9bp (43rd pct of 2y 4w moves) · 13w -16bp · 52w range position 79% (lo 3.962 / hi 5.311)
**Drivers (recent corr):** CL=F +0.69 [textbook] · ^NDX +0.53 [INVERTED] · T10YIE (missing) · DE10Y +0.61 [textbook] → **in charge: CL=F** (Oil / inflation channel (- = growth-scare channel))
**Last 20 sessions decomposed (R² 0.35, n=60):** actual +9bp = ^NDX +6bp · DE10Y -1bp · CL=F -1bp · unexplained +6bp
**Positioning (CFTC UST 10Y NOTE, 2026-12-21, + = long US 10y):** lev funds +2,607,232 (+41% OI, 4w +138,768, 99th pct of 3y) · asset mgrs -3,242,774 (-51% OI, 4w +4,201, 3rd pct of 3y)

### US 30y  `US30Y`  5.43% (2026-12-25)
**Move:** 1w +6bp · 4w +11bp (47th pct of 2y 4w moves) · 13w -7bp · 52w range position 77% (lo 4.633 / hi 5.665)
**Drivers (recent corr):** US2Y +0.95 [textbook] · T10YIE (missing) → **in charge: US2Y** (Front end)
**Last 20 sessions decomposed (R² 0.82, n=60):** actual +11bp = US2Y +8bp · unexplained +2bp
**Positioning (CFTC UST BOND, 2026-12-21, + = long US 30y):** lev funds +137,015 (+7% OI, 4w +34,454, 3rd pct of 3y) · asset mgrs -283,968 (-15% OI, 4w +44,172, 100th pct of 3y)

### Bund 10y  `DE10Y`  3.30% (2026-12-25)
**Move:** 1w +7bp · 4w -3bp (19th pct of 2y 4w moves) · 13w -30bp · 52w range position 63% (lo 2.69 / hi 3.66)
**Drivers (recent corr):** US10Y +0.61 [textbook] · BZ=F +0.53 [textbook] · FR_DE (missing) → **in charge: US10Y** (US spillover)
**Last 20 sessions decomposed (R² 0.15, n=60):** actual -3bp = US10Y +2bp · BZ=F -0bp · unexplained -5bp

### Gilt 10y  `GB10Y`  5.04% (2026-12-22)
**Move:** 1w +6bp · 4w -14bp (59th pct of 2y 4w moves) · 13w -17bp · 52w range position 61% (lo 4.352 / hi 5.478)
**Drivers (recent corr):** US10Y +0.77 [textbook] · GBPUSD=X +0.02 [weak] → **in charge: US10Y** (US spillover)
**Last 20 sessions decomposed (R² 0.47, n=57):** actual -14bp = US10Y +6bp · GBPUSD=X -0bp · unexplained -20bp

### JGB 10y  `JP10Y`  2.77% (2026-12-25)
**Move:** 1w +4bp · 4w +6bp (27th pct of 2y 4w moves) · 13w -30bp · 52w range position 69% (lo 2.039 / hi 3.111)
**Drivers (recent corr):** US10Y +0.50 [textbook] · USDJPY=X +0.13 [weak] → **in charge: US10Y** (Global duration)
**Last 20 sessions decomposed (R² 0.39, n=60):** actual +6bp = USDJPY=X +6bp · US10Y +6bp · unexplained -5bp

### Canada 10y  `CA10Y`  3.73% (2026-12-25)
**Move:** 1w +4bp · 4w +4bp (21st pct of 2y 4w moves) · 13w -21bp · 52w range position 70% (lo 3.13 / hi 3.99)
**Drivers (recent corr):** US10Y +0.85 [textbook] · CL=F +0.44 [textbook] → **in charge: US10Y** (US spillover)
**Last 20 sessions decomposed (R² 0.73, n=60):** actual +4bp = US10Y +6bp · CL=F -0bp · unexplained -2bp

### French spread (proxy)
_no data_


## 8. Commodities

### WTI crude  `CL=F`  80.93 (2026-12-25)
**Move:** 1w -0.4% · 4w -2.6% (24th pct of 2y 4w moves) · 13w -12.4% · 52w range position 44% (lo 55.99 / hi 112.9)
**Drivers (recent corr):** XLE +0.72 [textbook] · ^GSPC +0.32 [textbook, was INVERTED] · HG=F +0.36 [textbook, was INVERTED] · DX-Y.NYB +0.13 [weak] → **in charge: XLE** (Energy equities (do they believe the move?))
**Last 20 sessions decomposed (R² 0.34, n=60):** actual -2.6% = ^GSPC -0.8% · DX-Y.NYB -0.6% · XLE +0.6% · HG=F +0.0% · unexplained -1.8%
**Positioning (CFTC WTI-PHYSICAL, 2026-12-21, + = long WTI crude):** managed money +9,680 (+1% OI, 4w -2,282, 9th pct of 3y) · producers +393,212 (+22% OI, 4w +4,526, 99th pct of 3y)

### Gold  `GC=F`  3,647 (2026-12-25)
**Move:** 1w -0.8% · 4w +0.2% (3rd pct of 2y 4w moves) · 13w -15.6% · 52w range position 7% (lo 3,515 / hi 5,318)
**Drivers (recent corr):** DFII10 (missing) · DX-Y.NYB -0.61 [textbook] · SI=F +0.89 [textbook] · BTC-USD -0.17 [weak] → **in charge: SI=F** (Precious block)
**Last 20 sessions decomposed (R² 0.83, n=60):** actual +0.2% = DX-Y.NYB -0.8% · SI=F -0.5% · BTC-USD +0.2% · unexplained +1.2%
**Positioning (CFTC GOLD, 2026-12-21, + = long Gold):** managed money +105,651 (+28% OI, 4w +13,357, 25th pct of 3y) · producers -851 (-0% OI, 4w -306, 97th pct of 3y)

### Silver  `SI=F`  42.75 (2026-12-25)
**Move:** 1w +0.0% · 4w -1.0% (8th pct of 2y 4w moves) · 13w -33.5% · 52w range position 4% (lo 40.05 / hi 115.1)
**Drivers (recent corr):** GC=F +0.89 [textbook] · HG=F +0.81 [textbook] → **in charge: GC=F** (Gold)
**Last 20 sessions decomposed (R² 0.87, n=60):** actual -1.0% = GC=F +0.3% · HG=F -0.0% · unexplained -1.2%
**Positioning (CFTC SILVER, 2026-12-21, + = long Silver):** managed money -3,097 (-3% OI, 4w -1,960, 4th pct of 3y) · producers -10,284 (-9% OI, 4w +930, 99th pct of 3y)

### Copper  `HG=F`  5.514 (2026-12-25)
**Move:** 1w +2.4% · 4w -0.1% (1st pct of 2y 4w moves) · 13w -17.7% · 52w range position 18% (lo 5.222 / hi 6.804)
**Drivers (recent corr):** ^GSPC +0.65 [textbook] → **in charge: ^GSPC** (Global growth)
**Last 20 sessions decomposed (R² 0.27, n=60):** actual -0.1% = ^GSPC +1.2% · unexplained -1.2%
**Positioning (CFTC COPPER- #1, 2026-12-21, + = long Copper):** managed money +24,131 (+8% OI, 4w +5,790, 38th pct of 3y) · producers -17,485 (-6% OI, 4w +11,062, 98th pct of 3y)

### Nat gas (US)  `NG=F`  3.125 (2026-12-25)
**Move:** 1w -12.5% · 4w -10.5% (55th pct of 2y 4w moves) · 13w -2.2% · 52w range position 12% (lo 2.523 / hi 7.46)
**Drivers (recent corr):** CL=F +0.04 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.00, n=60):** actual -11.1% = CL=F +0.0% · unexplained -11.1%
**Positioning (CFTC NAT GAS NYME, 2026-12-21, + = long Nat gas (US)):** managed money -211,586 (-14% OI, 4w +39,063, 5th pct of 3y) · producers +28,529 (+2% OI, 4w +7,891, 96th pct of 3y)


## 9. Crypto

### Bitcoin  `BTC-USD`  49,481 (2026-12-25)
**Move:** 1w +8.3% · 4w -17.3% (80th pct of 2y 4w moves) · 13w -41.1% · 52w range position 10% (lo 43,989 / hi 96,929)
**Drivers (recent corr):** ^NDX +0.33 [textbook] · DX-Y.NYB -0.25 [weak] · GC=F -0.17 [weak] → **in charge: ^NDX** (Tech / speculation)
**Last 20 sessions decomposed (R² 0.24, n=60):** actual -19.1% = DX-Y.NYB -4.6% · ^NDX +3.9% · GC=F -0.0% · unexplained -18.3%
**Positioning (CFTC BITCOIN, 2026-12-21, + = long Bitcoin):** lev funds -5,273 (-30% OI, 4w -4,405, 94th pct of 3y) · asset mgrs +1,886 (+11% OI, 4w +923, 2nd pct of 3y)


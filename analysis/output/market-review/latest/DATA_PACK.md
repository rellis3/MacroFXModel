# Market Review Data Pack: 2026-12-18

Fetched 2026-12-18T01:44:07+00:00. Descriptive numbers for the weekly review (read with `education/market_reviews/PLAYBOOK.md`). Correlations are of daily moves: last 20 sessions vs the 60 before. They are noisy; a flip is a question, not a signal.

**Data notes:** fred DGS2: The read operation timed out · fred DFII10: The read operation timed out · fred T10YIE: The read operation timed out · fred BAMLH0A0HYM2: The read operation timed out · fred BAMLC0A0CM: The read operation timed out · calendar 2026-12-19: The read operation timed out · calendar 2026-12-20: The read operation timed out · calendar 2026-12-21: The read operation timed out · calendar 2026-12-22: The read operation timed out · calendar 2026-12-23: The read operation timed out · calendar 2026-12-24: The read operation timed out · calendar 2026-12-25: The read operation timed out · FRED DGS2 missing: US 2y = US 5y stand-in for this run · No local OAT/Bund futures: French spread proxy unavailable

## 1. Regime gauges: which story is the market trading?

| Pair | Recent | Before | Textbook sign | Status | What it means |
|---|---|---|---|---|---|
| CL=F vs US10Y | +0.50 | +0.04 | + | textbook | Oil vs yields: + = oil is an inflation story; - = oil is a growth tax (2008-style) |
| ^NDX vs US10Y | +0.48 | +0.33 | − | INVERTED | Stocks vs yields: - = rates drive stocks; + = growth scare, bonds hedge stocks |
| HYG_TLT vs ^NDX | +0.48 | +0.43 | + | textbook | Credit vs tech: high + = credit and equities are one trade (credit stress leading) |
| DX-Y.NYB vs ^GSPC | -0.04 | -0.04 | − | weak | Dollar vs stocks: - = safe-haven dollar; ~0/+ = "sell America" or liquidity dash |
| AUDUSD=X vs ^NDX | +0.39 | +0.39 | + | textbook | Aussie vs tech: near 0 = AUD trading commodities not risk |
| BTC-USD vs ^NDX | +0.43 | +0.64 | + | textbook | Bitcoin vs tech: high = one liquidity complex |
| XLE vs CL=F | +0.73 | +0.35 | + | textbook | Energy stocks vs oil: falling = equity investors fade the oil move |
| USDJPY=X vs US10Y | +0.15 | +0.33 | + | weak | Yen vs yields: high = yen is a pure rates trade |

Equity vol vs bond vol: VIX 20.4 (1y pct 77) · MOVE 88 (1y pct 74). When bond vol leads equity vol, the stress is in rates/credit first.

## 2. G10 FX

### EURUSD  `EURUSD=X`  1.074 (2026-12-18)
**Move:** 1w -0.2% · 4w -2.1% (74th pct of 2y 4w moves) · 13w -6.4% · 52w range position 5% (lo 1.067 / hi 1.202)
**Drivers (recent corr):** US_EA2 -0.18 [weak] · US_DE10 -0.17 [weak] · FR_DE (missing) · ^STOXX50E +0.01 [weak] · BZ=F -0.05 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.03, n=60):** actual -2.1% = US_EA2 -0.4% · US_DE10 +0.2% · BZ=F +0.0% · ^STOXX50E +0.0% · unexplained -2.0%
**Positioning (CFTC EURO FX, 2026-12-14, + = long EURUSD):** lev funds -76,438 (-8% OI, 4w +149, 3rd pct of 3y) · asset mgrs +246,047 (+24% OI, 4w +98,813, 30th pct of 3y)

### USDJPY  `USDJPY=X`  161.3 (2026-12-18)
**Move:** 1w -0.1% · 4w +1.0% (39th pct of 2y 4w moves) · 13w +3.3% · 52w range position 78% (lo 152.5 / hi 163.9)
**Drivers (recent corr):** US10Y +0.15 [weak] · US_JP10 +0.39 [textbook] · ^NDX -0.32 [INVERTED] · ^VIX +0.29 [weak] → **in charge: US_JP10** (US-Japan 10y gap)
**Last 20 sessions decomposed (R² 0.11, n=60):** actual +1.0% = ^VIX +0.1% · US_JP10 +0.1% · US10Y +0.1% · ^NDX +0.1% · unexplained +0.7%
**Positioning (CFTC JAPANESE YEN, 2026-12-14, + = long USDJPY):** lev funds +20,884 (+4% OI, 4w -2,906, 28th pct of 3y) · asset mgrs +36,626 (+8% OI, 4w +121,307, 75th pct of 3y)

### GBPUSD  `GBPUSD=X`  1.28 (2026-12-18)
**Move:** 1w -0.8% · 4w -2.2% (80th pct of 2y 4w moves) · 13w -4.2% · 52w range position 4% (lo 1.276 / hi 1.383)
**Drivers (recent corr):** US_GB10 -0.07 [weak] · GB10Y -0.08 [weak] · ^GSPC +0.15 [weak] · EURUSD=X +0.93 [textbook] → **in charge: EURUSD=X** (European block move)
**Last 20 sessions decomposed (R² 0.77, n=60):** actual -2.2% = EURUSD=X -1.8% · US_GB10 -0.3% · ^GSPC +0.1% · GB10Y +0.0% · unexplained -0.3%
**Positioning (CFTC BRITISH POUND, 2026-12-14, + = long GBPUSD):** lev funds -6,549 (-2% OI, 4w -35,339, 2nd pct of 3y) · asset mgrs -40,722 (-12% OI, 4w +63,893, 68th pct of 3y)

### USDCAD  `USDCAD=X`  1.442 (2026-12-18)
**Move:** 1w +0.1% · 4w +0.5% (26th pct of 2y 4w moves) · 13w +3.1% · 52w range position 94% (lo 1.349 / hi 1.448)
**Drivers (recent corr):** CL=F -0.27 [weak] · US_CA2 +0.35 [textbook] · ^GSPC -0.21 [weak] → **in charge: US_CA2** (US-Canada 2y rate gap)
**Last 20 sessions decomposed (R² 0.18, n=60):** actual +0.5% = US_CA2 +0.5% · ^GSPC -0.2% · CL=F +0.0% · unexplained +0.2%
**Positioning (CFTC CANADIAN DOLLAR, 2026-12-14, + = long USDCAD):** lev funds +73,446 (+18% OI, 4w +1,328, 75th pct of 3y) · asset mgrs +77,834 (+19% OI, 4w +83,199, 63rd pct of 3y)

### AUDUSD  `AUDUSD=X`  0.6457 (2026-12-18)
**Move:** 1w -0.5% · 4w -3.0% (84th pct of 2y 4w moves) · 13w -9.3% · 52w range position 8% (lo 0.6392 / hi 0.7255)
**Drivers (recent corr):** HG=F +0.50 [textbook] · ^NDX +0.39 [textbook] · GC=F +0.32 [textbook] → **in charge: HG=F** (Copper: China / metals demand)
**Last 20 sessions decomposed (R² 0.19, n=60):** actual -3.0% = ^NDX +0.5% · GC=F -0.2% · HG=F -0.0% · unexplained -3.3%
**Positioning (CFTC AUSTRALIAN DOLLAR, 2026-12-14, + = long AUDUSD):** lev funds +15,590 (+3% OI, 4w -22,390, 65th pct of 3y) · asset mgrs -66,616 (-14% OI, 4w +116,109, 24th pct of 3y)

### NZDUSD  `NZDUSD=X`  0.5356 (2026-12-18)
**Move:** 1w +0.1% · 4w -2.3% (68th pct of 2y 4w moves) · 13w -6.5% · 52w range position 5% (lo 0.5316 / hi 0.6076)
**Drivers (recent corr):** AUDUSD=X +0.77 [textbook] · ^GSPC +0.15 [weak] · US2Y -0.13 [weak] → **in charge: AUDUSD=X** (Antipodean block)
**Last 20 sessions decomposed (R² 0.44, n=60):** actual -2.3% = AUDUSD=X -2.0% · US2Y -0.1% · ^GSPC +0.0% · unexplained -0.2%
**Positioning (CFTC NZ DOLLAR, 2026-12-14, + = long NZDUSD):** lev funds -23,345 (-11% OI, 4w +250, 8th pct of 3y) · asset mgrs -36,773 (-17% OI, 4w +10,751, 34th pct of 3y)

### USDCHF  `USDCHF=X`  0.866 (2026-12-18)
**Move:** 1w +0.1% · 4w +2.6% (81st pct of 2y 4w moves) · 13w +5.0% · 52w range position 94% (lo 0.7632 / hi 0.8726)
**Drivers (recent corr):** US10Y +0.17 [weak] · ^VIX +0.31 [INVERTED] · GC=F -0.21 [weak] → **in charge: ^VIX** (Safe haven: CHF up in stress)
**Last 20 sessions decomposed (R² 0.18, n=60):** actual +2.6% = ^VIX -0.3% · US10Y +0.2% · GC=F -0.1% · unexplained +2.8%
**Positioning (CFTC SWISS FRANC, 2026-12-14, + = long USDCHF):** lev funds +13,225 (+9% OI, 4w -6,538, 79th pct of 3y) · asset mgrs +27,949 (+19% OI, 4w +16,745, 40th pct of 3y)


## 3. G10 crosses

### AUDNZD  `AUDNZD=X`  1.205 (2026-12-18)
**Move:** 1w -0.7% · 4w -0.7% (41st pct of 2y 4w moves) · 13w -3.0% · 52w range position 56% (lo 1.145 / hi 1.254)
**Drivers (recent corr):** HG=F +0.44 [textbook] · ^AXJO +0.13 [weak] → **in charge: HG=F** (Metals (AUD) vs dairy (NZD))
**Last 20 sessions decomposed (R² 0.06, n=60):** actual -0.7% = ^AXJO -0.0% · HG=F -0.0% · unexplained -0.7%

### EURGBP  `EURGBP=X`  0.8388 (2026-12-18)
**Move:** 1w +0.6% · 4w +0.1% (7th pct of 2y 4w moves) · 13w -2.4% · 52w range position 14% (lo 0.8324 / hi 0.876)
**Drivers (recent corr):** GB10Y -0.07 [weak] · FR_DE (missing) → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.02, n=60):** actual +0.1% = GB10Y +0.1% · unexplained -0.0%

### EURCHF  `EURCHF=X`  0.9298 (2026-12-18)
**Move:** 1w -0.1% · 4w +0.4% (29th pct of 2y 4w moves) · 13w -1.8% · 52w range position 62% (lo 0.9023 / hi 0.9466)
**Drivers (recent corr):** ^STOXX50E -0.02 [weak] · FR_DE (missing) · ^VIX +0.44 [INVERTED] → **in charge: ^VIX** (Haven flows)
**Last 20 sessions decomposed (R² 0.06, n=60):** actual +0.4% = ^VIX -0.3% · ^STOXX50E +0.0% · unexplained +0.7%


## 4. EM FX

### USDMXN  `USDMXN=X`  19.94 (2026-12-18)
**Move:** 1w -0.3% · 4w +4.5% (91st pct of 2y 4w moves) · 13w +16.2% · 52w range position 98% (lo 16.89 / hi 20)
**Drivers (recent corr):** ^VIX +0.23 [weak] · ^GSPC -0.21 [weak] · CL=F -0.05 [weak] · USDBRL=X +0.17 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.14, n=60):** actual +4.4% = ^VIX +1.3% · ^GSPC -1.0% · USDBRL=X -0.4% · CL=F -0.3% · unexplained +4.8%
**Positioning (CFTC MEXICAN PESO, 2026-12-14, + = long USDMXN):** lev funds -52,756 (-15% OI, 4w +9,489, 33rd pct of 3y) · asset mgrs +33,883 (+10% OI, 4w -5,667, 96th pct of 3y)

### USDBRL  `USDBRL=X`  5.665 (2026-12-18)
**Move:** 1w -1.9% · 4w -4.5% (90th pct of 2y 4w moves) · 13w +10.6% · 52w range position 74% (lo 4.906 / hi 5.933)
**Drivers (recent corr):** ^VIX +0.29 [weak] · HG=F -0.17 [weak] · EWZ -0.31 [textbook] → **in charge: EWZ** (Brazil equities (local flows))
**Last 20 sessions decomposed (R² 0.64, n=60):** actual -4.6% = EWZ -0.2% · ^VIX -0.0% · HG=F +0.0% · unexplained -4.4%
**Positioning (CFTC BRAZILIAN REAL, 2026-12-14, + = long USDBRL):** lev funds -6,014 (-8% OI, 4w +21,415, 33rd pct of 3y) · asset mgrs -25,216 (-32% OI, 4w +6,062, 68th pct of 3y)

### USDZAR  `USDZAR=X`  17.67 (2026-12-18)
**Move:** 1w +0.1% · 4w +1.0% (30th pct of 2y 4w moves) · 13w +8.7% · 52w range position 98% (lo 15.71 / hi 17.71)
**Drivers (recent corr):** GC=F -0.54 [textbook] · ^VIX +0.53 [textbook] · HG=F -0.41 [textbook] → **in charge: GC=F** (Gold / precious metals exporter)
**Last 20 sessions decomposed (R² 0.21, n=60):** actual +1.0% = ^VIX -0.7% · GC=F -0.5% · HG=F +0.0% · unexplained +2.2%
**Positioning (CFTC SO AFRICAN RAND, 2026-12-14, + = long USDZAR):** lev funds -15,784 (-38% OI, 4w -11,850, 1st pct of 3y) · asset mgrs -8,362 (-20% OI, 4w +5,208, 66th pct of 3y)

### USDKRW  `USDKRW=X`  1,342 (2026-12-18)
**Move:** 1w +1.2% · 4w +0.5% (21st pct of 2y 4w moves) · 13w -2.8% · 52w range position 12% (lo 1,312 / hi 1,552)
**Drivers (recent corr):** ^KS11 -0.31 [textbook] · SOXX +0.04 [weak] · DX-Y.NYB +0.28 [weak] → **in charge: ^KS11** (KOSPI (chip exporters))
**Last 20 sessions decomposed (R² 0.08, n=60):** actual +0.5% = DX-Y.NYB +0.7% · SOXX -0.3% · ^KS11 -0.1% · unexplained +0.1%


## 5. CE3 FX

### EURCZK  `EURCZK=X`  24.5 (2026-12-18)
**Move:** 1w +0.1% · 4w +0.4% (51st pct of 2y 4w moves) · 13w +0.8% · 52w range position 93% (lo 24.07 / hi 24.53)
**Drivers (recent corr):** ^STOXX50E -0.29 [weak] · EURPLN=X +0.57 [textbook] → **in charge: EURPLN=X** (CE3 block)
**Last 20 sessions decomposed (R² 0.32, n=60):** actual +0.4% = EURPLN=X +0.1% · ^STOXX50E -0.0% · unexplained +0.3%

### EURPLN  `EURPLN=X`  4.446 (2026-12-18)
**Move:** 1w -0.7% · 4w +0.2% (27th pct of 2y 4w moves) · 13w +2.2% · 52w range position 89% (lo 4.197 / hi 4.478)
**Drivers (recent corr):** ^STOXX50E -0.35 [textbook] · ^VIX +0.30 [textbook] → **in charge: ^STOXX50E** (European risk)
**Last 20 sessions decomposed (R² 0.14, n=60):** actual +0.2% = ^VIX -0.4% · ^STOXX50E -0.0% · unexplained +0.6%


## 6. Equities

### S&P 500  `^GSPC`  7,197 (2026-12-18)
**Move:** 1w +1.8% · 4w +4.1% (76th pct of 2y 4w moves) · 13w -5.9% · 52w range position 58% (lo 6,344 / hi 7,819)
**Drivers (recent corr):** US10Y +0.47 [INVERTED] · HYG_TLT +0.48 [textbook] · DX-Y.NYB -0.04 [weak] · CL=F -0.04 [weak] · ^VIX -0.93 [textbook] → **in charge: ^VIX** (Vol)
**Last 20 sessions decomposed (R² 0.90, n=60):** actual +4.1% = ^VIX +6.9% · DX-Y.NYB -0.4% · US10Y +0.1% · CL=F -0.1% · HYG_TLT +0.0% · unexplained -2.5%
**Positioning (CFTC E-MINI S&P 500, 2026-12-14, + = long S&P 500):** lev funds -158,377 (-6% OI, 4w +76,601, 100th pct of 3y) · asset mgrs +899,875 (+36% OI, 4w +4,826, 26th pct of 3y)

### Nasdaq 100  `^NDX`  27,406 (2026-12-18)
**Move:** 1w +4.2% · 4w +9.5% (88th pct of 2y 4w moves) · 13w -7.5% · 52w range position 54% (lo 22,953 / hi 31,224)
**Drivers (recent corr):** US10Y +0.48 [INVERTED] · SOXX +0.86 [textbook] · HYG_TLT +0.48 [textbook] · BTC-USD +0.43 [textbook] → **in charge: SOXX** (Semis / AI capex)
**Last 20 sessions decomposed (R² 0.85, n=60):** actual +9.1% = SOXX +4.1% · BTC-USD -1.8% · US10Y +0.1% · HYG_TLT -0.0% · unexplained +6.7%
**Positioning (CFTC NASDAQ MINI, 2026-12-14, + = long Nasdaq 100):** lev funds -3,173 (-1% OI, 4w +7,755, 89th pct of 3y) · asset mgrs +78,860 (+26% OI, 4w -4,040, 61st pct of 3y)

### Russell 2000  `^RUT`  2,668 (2026-12-18)
**Move:** 1w +0.8% · 4w +3.3% (45th pct of 2y 4w moves) · 13w -6.7% · 52w range position 39% (lo 2,414 / hi 3,068)
**Drivers (recent corr):** US2Y +0.42 [INVERTED] · HYG_TLT +0.43 [textbook] · ^GSPC +0.91 [textbook] → **in charge: ^GSPC** (Beta)
**Last 20 sessions decomposed (R² 0.83, n=60):** actual +3.3% = ^GSPC +4.0% · US2Y -0.4% · HYG_TLT +0.0% · unexplained -0.3%

### Euro Stoxx 50  `^STOXX50E`  5,949 (2026-12-18)
**Move:** 1w -2.1% · 4w +0.1% (2nd pct of 2y 4w moves) · 13w -4.6% · 52w range position 43% (lo 5,501 / hi 6,551)
**Drivers (recent corr):** FR_DE (missing) · ^GSPC +0.55 [textbook] · BZ=F -0.29 [weak] · EURUSD=X +0.01 [weak] → **in charge: ^GSPC** (US lead)
**Last 20 sessions decomposed (R² 0.38, n=60):** actual +0.1% = ^GSPC +1.6% · BZ=F +0.5% · EURUSD=X +0.0% · unexplained -2.1%

### CAC 40  `^FCHI`  8,013 (2026-12-18)
**Move:** 1w -2.6% · 4w +1.1% (24th pct of 2y 4w moves) · 13w -0.6% · 52w range position 33% (lo 7,666 / hi 8,726)
**Drivers (recent corr):** FR_DE (missing) · ^STOXX50E +0.90 [textbook] → **in charge: ^STOXX50E** (European block)
**Last 20 sessions decomposed (R² 0.81, n=60):** actual +1.1% = ^STOXX50E +0.1% · unexplained +1.0%

### DAX  `^GDAXI`  24,823 (2026-12-18)
**Move:** 1w -1.9% · 4w +0.1% (1st pct of 2y 4w moves) · 13w -1.9% · 52w range position 56% (lo 22,301 / hi 26,772)
**Drivers (recent corr):** DE10Y +0.41 [INVERTED] · ^GSPC +0.48 [textbook] → **in charge: ^GSPC** (Global risk)
**Last 20 sessions decomposed (R² 0.28, n=60):** actual +0.1% = ^GSPC +1.6% · DE10Y -0.3% · unexplained -1.2%

### FTSE 100  `^FTSE`  10,497 (2026-12-18)
**Move:** 1w -2.7% · 4w +1.5% (38th pct of 2y 4w moves) · 13w -1.5% · 52w range position 57% (lo 9,866 / hi 10,978)
**Drivers (recent corr):** BZ=F -0.08 [weak] · GBPUSD=X +0.21 [weak] · GB10Y +0.34 [INVERTED, was textbook] → **in charge: GB10Y** (Gilts)
**Last 20 sessions decomposed (R² 0.08, n=60):** actual +1.4% = GBPUSD=X -0.8% · GB10Y +0.5% · BZ=F +0.3% · unexplained +1.5%

### Nikkei 225  `^N225`  60,451 (2026-12-18)
**Move:** 1w +5.0% · 4w +7.1% (71st pct of 2y 4w moves) · 13w -7.0% · 52w range position 48% (lo 49,507 / hi 72,366)
**Drivers (recent corr):** USDJPY=X -0.60 [INVERTED] · ^NDX +0.63 [textbook] · SOXX +0.48 [textbook] → **in charge: ^NDX** (US tech lead (prior US day))
**Last 20 sessions decomposed (R² 0.37, n=60):** actual +6.9% = ^NDX +2.0% · USDJPY=X -0.9% · SOXX +0.0% · unexplained +5.7%

### KOSPI  `^KS11`  5,172 (2026-12-18)
**Move:** 1w +2.1% · 4w +6.2% (48th pct of 2y 4w moves) · 13w -25.0% · 52w range position 23% (lo 4,021 / hi 9,115)
**Drivers (recent corr):** SOXX +0.58 [textbook] · ^NDX +0.63 [textbook] → **in charge: ^NDX** (US tech (prior US day))
**Last 20 sessions decomposed (R² 0.25, n=60):** actual +6.0% = ^NDX +0.8% · SOXX -0.2% · unexplained +5.5%

### Hang Seng  `^HSI`  21,957 (2026-12-18)
**Move:** 1w -1.2% · 4w -2.0% (30th pct of 2y 4w moves) · 13w -11.3% · 52w range position 0% (lo 21,957 / hi 27,968)
**Drivers (recent corr):** ^NDX +0.01 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.00, n=60):** actual -2.0% = ^NDX +0.1% · unexplained -2.1%

### ASX 200  `^AXJO`  8,777 (2026-12-18)
**Move:** 1w -1.1% · 4w +2.1% (50th pct of 2y 4w moves) · 13w +0.5% · 52w range position 45% (lo 8,366 / hi 9,272)
**Drivers (recent corr):** HG=F +0.52 [textbook] · ^GSPC +0.72 [textbook] → **in charge: ^GSPC** (US lead (prior US day))
**Last 20 sessions decomposed (R² 0.39, n=60):** actual +2.1% = HG=F -0.3% · ^GSPC +0.1% · unexplained +2.4%


## 7. Rates

### US 2y  `US2Y`  4.80% (2026-12-18)
**Move:** 1w +7bp · 4w +10bp (44th pct of 2y 4w moves) · 13w -5bp · 52w range position 82% (lo 3.512 / hi 5.089)
**Drivers (recent corr):** CL=F +0.46 [textbook] · ^GSPC +0.54 [textbook] → **in charge: ^GSPC** (Risk-on = fewer cuts / more hikes)
**Last 20 sessions decomposed (R² 0.24, n=60):** actual +10bp = ^GSPC +9bp · CL=F -1bp · unexplained +3bp
**Positioning (CFTC UST 2Y NOTE, 2026-12-14, + = long US 2y):** lev funds +1,175,088 (+29% OI, 4w -113,807, 3rd pct of 3y) · asset mgrs -1,620,382 (-41% OI, 4w +35,609, 84th pct of 3y)

### US 10y  `US10Y`  4.97% (2026-12-18)
**Move:** 1w +9bp · 4w +6bp (26th pct of 2y 4w moves) · 13w -3bp · 52w range position 75% (lo 3.962 / hi 5.311)
**Drivers (recent corr):** CL=F +0.50 [textbook] · ^NDX +0.48 [INVERTED] · T10YIE (missing) · DE10Y +0.69 [textbook] → **in charge: DE10Y** (Global duration)
**Last 20 sessions decomposed (R² 0.30, n=60):** actual +6bp = ^NDX +12bp · DE10Y -5bp · CL=F -2bp · unexplained +1bp
**Positioning (CFTC UST 10Y NOTE, 2026-12-14, + = long US 10y):** lev funds +2,583,067 (+41% OI, 4w +100,624, 99th pct of 3y) · asset mgrs -3,185,536 (-51% OI, 4w +85,298, 3rd pct of 3y)

### US 30y  `US30Y`  5.36% (2026-12-18)
**Move:** 1w +10bp · 4w +6bp (30th pct of 2y 4w moves) · 13w +3bp · 52w range position 71% (lo 4.633 / hi 5.665)
**Drivers (recent corr):** US2Y +0.94 [textbook] · T10YIE (missing) → **in charge: US2Y** (Front end)
**Last 20 sessions decomposed (R² 0.81, n=60):** actual +6bp = US2Y +7bp · unexplained -1bp
**Positioning (CFTC UST BOND, 2026-12-14, + = long US 30y):** lev funds +136,061 (+7% OI, 4w -9,168, 3rd pct of 3y) · asset mgrs -325,240 (-17% OI, 4w +46,554, 99th pct of 3y)

### Bund 10y  `DE10Y`  3.19% (2026-12-18)
**Move:** 1w +1bp · 4w -18bp (74th pct of 2y 4w moves) · 13w -33bp · 52w range position 52% (lo 2.69 / hi 3.66)
**Drivers (recent corr):** US10Y +0.69 [textbook] · BZ=F +0.29 [weak] · FR_DE (missing) → **in charge: US10Y** (US spillover)
**Last 20 sessions decomposed (R² 0.06, n=60):** actual -18bp = US10Y +1bp · BZ=F +0bp · unexplained -19bp

### Gilt 10y  `GB10Y`  4.98% (2026-12-18)
**Move:** 1w -4bp · 4w -26bp (86th pct of 2y 4w moves) · 13w -31bp · 52w range position 55% (lo 4.352 / hi 5.478)
**Drivers (recent corr):** US10Y +0.71 [textbook] · GBPUSD=X -0.08 [weak] → **in charge: US10Y** (US spillover)
**Last 20 sessions decomposed (R² 0.38, n=60):** actual -26bp = US10Y +3bp · GBPUSD=X +2bp · unexplained -31bp

### JGB 10y  `JP10Y`  2.70% (2026-12-18)
**Move:** 1w +12bp · 4w -14bp (58th pct of 2y 4w moves) · 13w -28bp · 52w range position 62% (lo 2.021 / hi 3.111)
**Drivers (recent corr):** US10Y +0.34 [textbook] · USDJPY=X +0.29 [weak] → **in charge: US10Y** (Global duration)
**Last 20 sessions decomposed (R² 0.38, n=60):** actual -14bp = USDJPY=X +4bp · US10Y -3bp · unexplained -15bp

### Canada 10y  `CA10Y`  3.58% (2026-12-18)
**Move:** 1w -1bp · 4w -11bp (46th pct of 2y 4w moves) · 13w -29bp · 52w range position 52% (lo 3.13 / hi 3.99)
**Drivers (recent corr):** US10Y +0.79 [textbook] · CL=F +0.27 [weak] → **in charge: US10Y** (US spillover)
**Last 20 sessions decomposed (R² 0.68, n=60):** actual -11bp = US10Y +4bp · CL=F -0bp · unexplained -14bp

### French spread (proxy)
_no data_


## 8. Commodities

### WTI crude  `CL=F`  80.54 (2026-12-18)
**Move:** 1w +4.3% · 4w -4.1% (35th pct of 2y 4w moves) · 13w -19.7% · 52w range position 43% (lo 55.99 / hi 112.9)
**Drivers (recent corr):** XLE +0.73 [textbook] · ^GSPC -0.04 [weak] · HG=F +0.01 [weak] · DX-Y.NYB -0.00 [weak] → **in charge: XLE** (Energy equities (do they believe the move?))
**Last 20 sessions decomposed (R² 0.26, n=60):** actual -4.2% = XLE -4.5% · ^GSPC -1.7% · DX-Y.NYB -0.2% · HG=F +0.0% · unexplained +2.2%
**Positioning (CFTC WTI-PHYSICAL, 2026-12-14, + = long WTI crude):** managed money -7,675 (-0% OI, 4w -23,489, 6th pct of 3y) · producers +387,300 (+21% OI, 4w +2,073, 98th pct of 3y)

### Gold  `GC=F`  3,722 (2026-12-18)
**Move:** 1w -0.6% · 4w +5.9% (59th pct of 2y 4w moves) · 13w -15.9% · 52w range position 11% (lo 3,515 / hi 5,318)
**Drivers (recent corr):** DFII10 (missing) · DX-Y.NYB -0.14 [weak] · SI=F +0.93 [textbook] · BTC-USD +0.02 [weak] → **in charge: SI=F** (Precious block)
**Last 20 sessions decomposed (R² 0.84, n=60):** actual +5.7% = SI=F +2.7% · DX-Y.NYB -0.8% · BTC-USD +0.4% · unexplained +3.4%
**Positioning (CFTC GOLD, 2026-12-14, + = long Gold):** managed money +107,629 (+30% OI, 4w +4,687, 29th pct of 3y) · producers -721 (-0% OI, 4w +3,870, 99th pct of 3y)

### Silver  `SI=F`  43.38 (2026-12-18)
**Move:** 1w +0.2% · 4w +5.7% (38th pct of 2y 4w moves) · 13w -34.8% · 52w range position 4% (lo 40.05 / hi 115.1)
**Drivers (recent corr):** GC=F +0.93 [textbook] · HG=F +0.89 [textbook] → **in charge: GC=F** (Gold)
**Last 20 sessions decomposed (R² 0.88, n=60):** actual +5.6% = GC=F +7.6% · HG=F -0.0% · unexplained -2.0%
**Positioning (CFTC SILVER, 2026-12-14, + = long Silver):** managed money -4,428 (-4% OI, 4w -4,428, 2nd pct of 3y) · producers -10,566 (-9% OI, 4w -10,786, 99th pct of 3y)

### Copper  `HG=F`  5.472 (2026-12-18)
**Move:** 1w +1.5% · 4w -0.1% (1st pct of 2y 4w moves) · 13w -17.3% · 52w range position 16% (lo 5.222 / hi 6.804)
**Drivers (recent corr):** ^GSPC +0.68 [textbook] → **in charge: ^GSPC** (Global growth)
**Last 20 sessions decomposed (R² 0.29, n=60):** actual -0.1% = ^GSPC +2.7% · unexplained -2.8%
**Positioning (CFTC COPPER- #1, 2026-12-14, + = long Copper):** managed money +23,183 (+8% OI, 4w -5,509, 35th pct of 3y) · producers -19,827 (-7% OI, 4w +13,187, 98th pct of 3y)

### Nat gas (US)  `NG=F`  3.627 (2026-12-18)
**Move:** 1w -8.7% · 4w +6.3% (34th pct of 2y 4w moves) · 13w +24.6% · 52w range position 22% (lo 2.523 / hi 7.46)
**Drivers (recent corr):** CL=F +0.22 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.00, n=60):** actual +6.1% = CL=F -0.0% · unexplained +6.2%
**Positioning (CFTC NAT GAS NYME, 2026-12-14, + = long Nat gas (US)):** managed money -244,942 (-16% OI, 4w -33,397, 2nd pct of 3y) · producers +31,266 (+2% OI, 4w +13,793, 99th pct of 3y)


## 9. Crypto

### Bitcoin  `BTC-USD`  45,304 (2026-12-18)
**Move:** 1w -3.5% · 4w -23.0% (90th pct of 2y 4w moves) · 13w -44.0% · 52w range position 2% (lo 43,989 / hi 96,929)
**Drivers (recent corr):** ^NDX +0.43 [textbook] · DX-Y.NYB -0.12 [weak] · GC=F +0.02 [weak] → **in charge: ^NDX** (Tech / speculation)
**Last 20 sessions decomposed (R² 0.26, n=60):** actual -26.1% = ^NDX +7.5% · DX-Y.NYB -3.6% · GC=F -1.0% · unexplained -28.9%
**Positioning (CFTC BITCOIN, 2026-12-14, + = long Bitcoin):** lev funds -2,689 (-14% OI, 4w -1,478, 96th pct of 3y) · asset mgrs +2,224 (+12% OI, 4w -61, 4th pct of 3y)


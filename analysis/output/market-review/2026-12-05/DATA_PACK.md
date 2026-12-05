# Market Review Data Pack: 2026-12-05

Fetched 2026-12-05T16:34:13+00:00. Descriptive numbers for the weekly review (read with `education/market_reviews/PLAYBOOK.md`). Correlations are of daily moves: last 20 sessions vs the 60 before. They are noisy; a flip is a question, not a signal.

**Data notes:** fred DGS2: The read operation timed out · fred DFII10: The read operation timed out · fred T10YIE: The read operation timed out · fred BAMLH0A0HYM2: The read operation timed out · fred BAMLC0A0CM: The read operation timed out · FRED DGS2 missing: US 2y = US 5y stand-in for this run · No local OAT/Bund futures: French spread proxy unavailable

## 1. Regime gauges: which story is the market trading?

| Pair | Recent | Before | Textbook sign | Status | What it means |
|---|---|---|---|---|---|
| CL=F vs US10Y | +0.26 | +0.03 | + | weak | Oil vs yields: + = oil is an inflation story; - = oil is a growth tax (2008-style) |
| ^NDX vs US10Y | +0.45 | +0.25 | − | INVERTED | Stocks vs yields: - = rates drive stocks; + = growth scare, bonds hedge stocks |
| HYG_TLT vs ^NDX | +0.48 | +0.34 | + | textbook | Credit vs tech: high + = credit and equities are one trade (credit stress leading) |
| DX-Y.NYB vs ^GSPC | +0.26 | +0.06 | − | weak | Dollar vs stocks: - = safe-haven dollar; ~0/+ = "sell America" or liquidity dash |
| AUDUSD=X vs ^NDX | +0.02 | +0.44 | + | weak | Aussie vs tech: near 0 = AUD trading commodities not risk |
| BTC-USD vs ^NDX | +0.51 | +0.53 | + | textbook | Bitcoin vs tech: high = one liquidity complex |
| XLE vs CL=F | +0.62 | +0.34 | + | textbook | Energy stocks vs oil: falling = equity investors fade the oil move |
| USDJPY=X vs US10Y | +0.44 | +0.34 | + | textbook | Yen vs yields: high = yen is a pure rates trade |

Equity vol vs bond vol: VIX 21.7 (1y pct 85) · MOVE 90 (1y pct 77). When bond vol leads equity vol, the stress is in rates/credit first.

## 2. G10 FX

### EURUSD  `EURUSD=X`  1.081 (2026-12-04)
**Move:** 1w -1.4% · 4w -3.7% (94th pct of 2y 4w moves) · 13w -7.0% · 52w range position 0% (lo 1.081 / hi 1.202)
**Drivers (recent corr):** US_EA2 -0.19 [weak] · US_DE10 -0.19 [weak] · FR_DE (missing) · ^STOXX50E -0.34 [INVERTED] · BZ=F +0.24 [weak] → **in charge: ^STOXX50E** (Euro equities / euro-area growth)
**Last 20 sessions decomposed (R² 0.03, n=60):** actual -3.8% = US_EA2 -0.1% · BZ=F +0.1% · US_DE10 +0.1% · ^STOXX50E -0.0% · unexplained -3.8%
**Positioning (CFTC EURO FX, 2026-12-01, + = long EURUSD):** lev funds -62,701 (-7% OI, 4w +15,858, 5th pct of 3y) · asset mgrs +188,237 (+21% OI, 4w +43,312, 13th pct of 3y)
**This week:** 12-07 06:00 ET United States: NFIB Small Business Optimism (cons 98.3, prev 97.8) · 12-07 08:30 ET United States: Nonfarm Productivity (cons 4.3%, prev 3.6%) · 12-08 06:00 ET United States: NFIB Small Business Optimism (cons 98.5, prev 97.8) · 12-08 08:30 ET United States: Nonfarm Productivity (cons 3.6%, prev 3.6%) · 12-09 14:00 ET United States: Fed Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-09 14:30 ET United States: FOMC Press Conference

### USDJPY  `USDJPY=X`  160.9 (2026-12-04)
**Move:** 1w +1.0% · 4w +2.2% (72nd pct of 2y 4w moves) · 13w +3.4% · 52w range position 74% (lo 152.5 / hi 163.9)
**Drivers (recent corr):** US10Y +0.44 [textbook] · US_JP10 +0.29 [weak] · ^NDX +0.06 [weak] · ^VIX -0.05 [weak] → **in charge: US10Y** (US yields: the carry engine)
**Last 20 sessions decomposed (R² 0.21, n=60):** actual +2.2% = US10Y +0.4% · ^VIX -0.2% · US_JP10 -0.0% · ^NDX -0.0% · unexplained +2.0%
**Positioning (CFTC JAPANESE YEN, 2026-12-01, + = long USDJPY):** lev funds +25,512 (+6% OI, 4w +10,695, 34th pct of 3y) · asset mgrs -53,047 (-12% OI, 4w +26,340, 34th pct of 3y)
**This week:** 12-07 06:00 ET United States: NFIB Small Business Optimism (cons 98.3, prev 97.8) · 12-07 08:30 ET United States: Nonfarm Productivity (cons 4.3%, prev 3.6%) · 12-08 06:00 ET United States: NFIB Small Business Optimism (cons 98.5, prev 97.8) · 12-08 08:30 ET United States: Nonfarm Productivity (cons 3.6%, prev 3.6%) · 12-09 14:00 ET United States: Fed Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-09 14:30 ET United States: FOMC Press Conference

### GBPUSD  `GBPUSD=X`  1.297 (2026-12-04)
**Move:** 1w -1.1% · 4w -3.6% (98th pct of 2y 4w moves) · 13w -4.2% · 52w range position 0% (lo 1.297 / hi 1.383)
**Drivers (recent corr):** US_GB10 -0.26 [weak] · GB10Y -0.13 [weak] · ^GSPC -0.18 [weak] · EURUSD=X +0.84 [textbook] → **in charge: EURUSD=X** (European block move)
**Last 20 sessions decomposed (R² 0.72, n=60):** actual -3.7% = EURUSD=X -3.4% · US_GB10 -0.1% · ^GSPC -0.0% · GB10Y -0.0% · unexplained -0.2%
**Positioning (CFTC BRITISH POUND, 2026-12-01, + = long GBPUSD):** lev funds +20,693 (+7% OI, 4w -5,970, 22nd pct of 3y) · asset mgrs -94,585 (-34% OI, 4w +26,578, 27th pct of 3y)
**This week:** 12-07 06:00 ET United States: NFIB Small Business Optimism (cons 98.3, prev 97.8) · 12-07 08:30 ET United States: Nonfarm Productivity (cons 4.3%, prev 3.6%) · 12-08 06:00 ET United States: NFIB Small Business Optimism (cons 98.5, prev 97.8) · 12-08 08:30 ET United States: Nonfarm Productivity (cons 3.6%, prev 3.6%) · 12-09 14:00 ET United States: Fed Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-09 14:30 ET United States: FOMC Press Conference

### USDCAD  `USDCAD=X`  1.427 (2026-12-04)
**Move:** 1w +0.2% · 4w +1.8% (77th pct of 2y 4w moves) · 13w +3.5% · 52w range position 89% (lo 1.349 / hi 1.437)
**Drivers (recent corr):** CL=F -0.60 [textbook] · US_CA2 +0.45 [textbook] · ^GSPC +0.26 [weak] → **in charge: CL=F** (Oil: Canada exports it (terms of trade))
**Last 20 sessions decomposed (R² 0.16, n=60):** actual +1.8% = US_CA2 -0.3% · CL=F +0.0% · ^GSPC +0.0% · unexplained +2.1%
**Positioning (CFTC CANADIAN DOLLAR, 2026-12-01, + = long USDCAD):** lev funds +64,356 (+18% OI, 4w -21,946, 63rd pct of 3y) · asset mgrs +28,119 (+8% OI, 4w +44,572, 29th pct of 3y)
**This week:** 12-07 06:00 ET United States: NFIB Small Business Optimism (cons 98.3, prev 97.8) · 12-07 08:30 ET United States: Nonfarm Productivity (cons 4.3%, prev 3.6%) · 12-08 06:00 ET United States: NFIB Small Business Optimism (cons 98.5, prev 97.8) · 12-08 08:30 ET United States: Nonfarm Productivity (cons 3.6%, prev 3.6%) · 12-09 09:45 ET Canada: BoC Interest Rate Decision (cons 2.75%, prev 2.50%) · 12-09 10:30 ET Canada: BOC Press Conference

### AUDUSD  `AUDUSD=X`  0.662 (2026-12-04)
**Move:** 1w -0.2% · 4w -4.5% (95th pct of 2y 4w moves) · 13w -8.1% · 52w range position 3% (lo 0.6602 / hi 0.7255)
**Drivers (recent corr):** HG=F +0.16 [weak] · ^NDX +0.02 [weak] · GC=F +0.19 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.08, n=60):** actual -4.6% = HG=F -0.3% · GC=F +0.2% · ^NDX -0.0% · unexplained -4.5%
**Positioning (CFTC AUSTRALIAN DOLLAR, 2026-12-01, + = long AUDUSD):** lev funds +9,621 (+2% OI, 4w -40,485, 63rd pct of 3y) · asset mgrs -137,560 (-28% OI, 4w -6,780, 3rd pct of 3y)
**This week:** 12-07 06:00 ET United States: NFIB Small Business Optimism (cons 98.3, prev 97.8) · 12-07 08:30 ET United States: Nonfarm Productivity (cons 4.3%, prev 3.6%) · 12-08 06:00 ET United States: NFIB Small Business Optimism (cons 98.5, prev 97.8) · 12-08 08:30 ET United States: Nonfarm Productivity (cons 3.6%, prev 3.6%) · 12-09 14:00 ET United States: Fed Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-09 14:30 ET United States: FOMC Press Conference

### NZDUSD  `NZDUSD=X`  0.5389 (2026-12-04)
**Move:** 1w -1.5% · 4w -3.7% (89th pct of 2y 4w moves) · 13w -8.4% · 52w range position 0% (lo 0.5389 / hi 0.6076)
**Drivers (recent corr):** AUDUSD=X +0.55 [textbook] · ^GSPC -0.07 [weak] · US2Y -0.18 [weak] → **in charge: AUDUSD=X** (Antipodean block)
**Last 20 sessions decomposed (R² 0.36, n=60):** actual -3.8% = AUDUSD=X -2.6% · US2Y -0.2% · ^GSPC +0.0% · unexplained -1.0%
**Positioning (CFTC NZ DOLLAR, 2026-12-01, + = long NZDUSD):** lev funds -19,007 (-11% OI, 4w +4,147, 15th pct of 3y) · asset mgrs -50,356 (-30% OI, 4w -3,656, 9th pct of 3y)
**This week:** 12-07 06:00 ET United States: NFIB Small Business Optimism (cons 98.3, prev 97.8) · 12-07 08:30 ET United States: Nonfarm Productivity (cons 4.3%, prev 3.6%) · 12-07 20:00 ET New Zealand: RBNZ Interest Rate Decision (cons 3.00%, prev 2.75%) · 12-07 20:00 ET New Zealand: RBNZ Monetary Policy Statement · 12-07 21:00 ET New Zealand: RBNZ Press Conference · 12-08 06:00 ET United States: NFIB Small Business Optimism (cons 98.5, prev 97.8)

### USDCHF  `USDCHF=X`  0.8529 (2026-12-04)
**Move:** 1w +2.2% · 4w +4.6% (97th pct of 2y 4w moves) · 13w +5.6% · 52w range position 100% (lo 0.7632 / hi 0.8529)
**Drivers (recent corr):** US10Y +0.36 [textbook] · ^VIX -0.11 [weak] · GC=F -0.01 [weak] → **in charge: US10Y** (US yields)
**Last 20 sessions decomposed (R² 0.24, n=60):** actual +4.5% = US10Y +0.5% · ^VIX -0.0% · GC=F +0.0% · unexplained +4.0%
**Positioning (CFTC SWISS FRANC, 2026-12-01, + = long USDCHF):** lev funds +12,055 (+9% OI, 4w -4,790, 76th pct of 3y) · asset mgrs +14,627 (+11% OI, 4w -6,226, 13th pct of 3y)
**This week:** 12-07 06:00 ET United States: NFIB Small Business Optimism (cons 98.3, prev 97.8) · 12-07 08:30 ET United States: Nonfarm Productivity (cons 4.3%, prev 3.6%) · 12-08 06:00 ET United States: NFIB Small Business Optimism (cons 98.5, prev 97.8) · 12-08 08:30 ET United States: Nonfarm Productivity (cons 3.6%, prev 3.6%) · 12-09 14:00 ET United States: Fed Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-09 14:30 ET United States: FOMC Press Conference


## 3. G10 crosses

### AUDNZD  `AUDNZD=X`  1.228 (2026-12-04)
**Move:** 1w +1.3% · 4w -0.8% (45th pct of 2y 4w moves) · 13w +0.4% · 52w range position 77% (lo 1.144 / hi 1.254)
**Drivers (recent corr):** HG=F +0.25 [weak] · ^AXJO +0.19 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.05, n=60):** actual -0.8% = HG=F -0.5% · ^AXJO -0.0% · unexplained -0.3%
**This week:** 12-07 20:00 ET New Zealand: RBNZ Interest Rate Decision (cons 3.00%, prev 2.75%) · 12-07 20:00 ET New Zealand: RBNZ Monetary Policy Statement · 12-07 21:00 ET New Zealand: RBNZ Press Conference · 12-08 20:00 ET New Zealand: RBNZ Interest Rate Decision (cons 3.00%, prev 2.75%) · 12-08 20:00 ET New Zealand: RBNZ Monetary Policy Statement · 12-08 21:00 ET New Zealand: RBNZ Press Conference

### EURGBP  `EURGBP=X`  0.8339 (2026-12-04)
**Move:** 1w -0.4% · 4w -0.1% (7th pct of 2y 4w moves) · 13w -3.0% · 52w range position 3% (lo 0.8324 / hi 0.8784)
**Drivers (recent corr):** GB10Y -0.12 [weak] · FR_DE (missing) → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.00, n=60):** actual -0.1% = GB10Y -0.0% · unexplained -0.0%
**This week:** 12-11 02:00 ET United Kingdom: GDP · 12-11 02:00 ET United Kingdom: Monthly GDP 3M/3M Change · 12-11 05:00 ET Italy: Italian Quarterly Unemployment Rate · 12-11 07:00 ET United Kingdom: NIESR Monthly GDP Tracker

### EURCHF  `EURCHF=X`  0.9222 (2026-12-04)
**Move:** 1w +0.7% · 4w +0.7% (53rd pct of 2y 4w moves) · 13w -1.8% · 52w range position 45% (lo 0.9023 / hi 0.9466)
**Drivers (recent corr):** ^STOXX50E +0.15 [weak] · FR_DE (missing) · ^VIX +0.15 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.04, n=60):** actual +0.7% = ^VIX -0.1% · ^STOXX50E +0.0% · unexplained +0.7%
**This week:** 12-10 03:30 ET Switzerland: SNB Interest Rate Decision (cons 0.00%, prev 0.00%) · 12-10 04:00 ET Switzerland: SNB Press Conference · 12-11 05:00 ET Italy: Italian Quarterly Unemployment Rate


## 4. EM FX

### USDMXN  `USDMXN=X`  19.7 (2026-12-04)
**Move:** 1w +0.0% · 4w +4.9% (95th pct of 2y 4w moves) · 13w +16.5% · 52w range position 100% (lo 16.89 / hi 19.7)
**Drivers (recent corr):** ^VIX +0.09 [weak] · ^GSPC -0.13 [weak] · CL=F +0.02 [weak] · USDBRL=X +0.09 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.14, n=60):** actual +4.8% = CL=F -0.7% · USDBRL=X +0.2% · ^VIX +0.2% · ^GSPC +0.2% · unexplained +4.9%
**Positioning (CFTC MEXICAN PESO, 2026-12-01, + = long USDMXN):** lev funds -59,153 (-19% OI, 4w +12,228, 17th pct of 3y) · asset mgrs +37,893 (+12% OI, 4w +1,544, 98th pct of 3y)
**This week:** 12-07 06:00 ET United States: NFIB Small Business Optimism (cons 98.3, prev 97.8) · 12-07 08:30 ET United States: Nonfarm Productivity (cons 4.3%, prev 3.6%) · 12-08 06:00 ET United States: NFIB Small Business Optimism (cons 98.5, prev 97.8) · 12-08 08:30 ET United States: Nonfarm Productivity (cons 3.6%, prev 3.6%) · 12-09 14:00 ET United States: Fed Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-09 14:30 ET United States: FOMC Press Conference

### USDBRL  `USDBRL=X`  5.659 (2026-12-04)
**Move:** 1w +0.1% · 4w +2.8% (68th pct of 2y 4w moves) · 13w +10.9% · 52w range position 73% (lo 4.906 / hi 5.933)
**Drivers (recent corr):** ^VIX +0.19 [weak] · HG=F -0.22 [weak] · EWZ -0.44 [textbook] → **in charge: EWZ** (Brazil equities (local flows))
**Last 20 sessions decomposed (R² 0.67, n=60):** actual +2.8% = EWZ +0.7% · HG=F -0.2% · ^VIX +0.0% · unexplained +2.3%
**Positioning (CFTC BRAZILIAN REAL, 2026-12-01, + = long USDBRL):** lev funds -24,854 (-22% OI, 4w +13,759, 4th pct of 3y) · asset mgrs -23,188 (-21% OI, 4w +26,691, 69th pct of 3y)
**This week:** 12-07 06:00 ET United States: NFIB Small Business Optimism (cons 98.3, prev 97.8) · 12-07 07:00 ET Brazil: Retail Sales · 12-07 08:30 ET United States: Nonfarm Productivity (cons 4.3%, prev 3.6%) · 12-08 06:00 ET United States: NFIB Small Business Optimism (cons 98.5, prev 97.8) · 12-08 07:00 ET Brazil: Retail Sales · 12-08 08:30 ET United States: Nonfarm Productivity (cons 3.6%, prev 3.6%)

### USDZAR  `USDZAR=X`  17.37 (2026-12-04)
**Move:** 1w -0.9% · 4w +5.4% (93rd pct of 2y 4w moves) · 13w +8.7% · 52w range position 90% (lo 15.71 / hi 17.54)
**Drivers (recent corr):** GC=F -0.62 [textbook] · ^VIX +0.33 [textbook] · HG=F -0.61 [textbook] → **in charge: GC=F** (Gold / precious metals exporter)
**Last 20 sessions decomposed (R² 0.17, n=60):** actual +5.3% = GC=F +0.6% · HG=F +0.4% · ^VIX -0.2% · unexplained +4.5%
**Positioning (CFTC SO AFRICAN RAND, 2026-12-01, + = long USDZAR):** lev funds -12,446 (-31% OI, 4w -6,129, 3rd pct of 3y) · asset mgrs -3,335 (-8% OI, 4w +11,188, 84th pct of 3y)
**This week:** 12-07 06:00 ET United States: NFIB Small Business Optimism (cons 98.3, prev 97.8) · 12-07 08:30 ET United States: Nonfarm Productivity (cons 4.3%, prev 3.6%) · 12-08 06:00 ET United States: NFIB Small Business Optimism (cons 98.5, prev 97.8) · 12-08 08:30 ET United States: Nonfarm Productivity (cons 3.6%, prev 3.6%) · 12-09 06:00 ET South Africa: Retail Sales · 12-09 14:00 ET United States: Fed Interest Rate Decision (cons 4.25%, prev 4.00%)

### USDKRW  `USDKRW=X`  1,316 (2026-12-04)
**Move:** 1w -2.0% · 4w -2.9% (80th pct of 2y 4w moves) · 13w -2.9% · 52w range position 0% (lo 1,316 / hi 1,552)
**Drivers (recent corr):** ^KS11 -0.38 [textbook] · SOXX -0.23 [weak] · DX-Y.NYB +0.03 [weak] → **in charge: ^KS11** (KOSPI (chip exporters))
**Last 20 sessions decomposed (R² 0.05, n=60):** actual -3.0% = DX-Y.NYB +0.2% · SOXX -0.0% · ^KS11 -0.0% · unexplained -3.1%
**This week:** 12-07 06:00 ET United States: NFIB Small Business Optimism (cons 98.3, prev 97.8) · 12-07 08:30 ET United States: Nonfarm Productivity (cons 4.3%, prev 3.6%) · 12-07 18:00 ET South Korea: GDP (cons 3.4%, prev 3.4%) · 12-08 06:00 ET United States: NFIB Small Business Optimism (cons 98.5, prev 97.8) · 12-08 08:30 ET United States: Nonfarm Productivity (cons 3.6%, prev 3.6%) · 12-08 18:00 ET South Korea: GDP (cons 3.4%, prev 3.4%)


## 5. CE3 FX

### EURCZK  `EURCZK=X`  24.32 (2026-12-04)
**Move:** 1w -0.3% · 4w +0.0% (6th pct of 2y 4w moves) · 13w +0.6% · 52w range position 53% (lo 24.07 / hi 24.53)
**Drivers (recent corr):** ^STOXX50E +0.06 [weak] · EURPLN=X +0.57 [textbook] → **in charge: EURPLN=X** (CE3 block)
**Last 20 sessions decomposed (R² 0.38, n=60):** actual +0.0% = EURPLN=X +0.2% · ^STOXX50E +0.0% · unexplained -0.2%
**This week:** 12-11 05:00 ET Italy: Italian Quarterly Unemployment Rate

### EURPLN  `EURPLN=X`  4.433 (2026-12-04)
**Move:** 1w -0.9% · 4w +0.7% (65th pct of 2y 4w moves) · 13w +2.6% · 52w range position 85% (lo 4.197 / hi 4.475)
**Drivers (recent corr):** ^STOXX50E -0.25 [weak] · ^VIX +0.24 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.12, n=60):** actual +0.7% = ^VIX -0.1% · ^STOXX50E -0.0% · unexplained +0.8%
**This week:** 12-11 05:00 ET Italy: Italian Quarterly Unemployment Rate


## 6. Equities

### S&P 500  `^GSPC`  7,297 (2026-12-04)
**Move:** 1w -0.0% · 4w -1.1% (23rd pct of 2y 4w moves) · 13w -5.5% · 52w range position 65% (lo 6,344 / hi 7,819)
**Drivers (recent corr):** US10Y +0.44 [INVERTED] · HYG_TLT +0.48 [textbook] · DX-Y.NYB +0.26 [weak] · CL=F -0.32 [textbook] · ^VIX -0.98 [textbook] → **in charge: ^VIX** (Vol)
**Last 20 sessions decomposed (R² 0.90, n=60):** actual -1.1% = ^VIX +1.7% · US10Y -0.5% · DX-Y.NYB +0.2% · CL=F +0.2% · HYG_TLT +0.2% · unexplained -2.9%
**Positioning (CFTC E-MINI S&P 500, 2026-12-01, + = long S&P 500):** lev funds -248,360 (-12% OI, 4w +123,958, 91st pct of 3y) · asset mgrs +931,356 (+44% OI, 4w +2,772, 49th pct of 3y)
**This week:** 12-07 06:00 ET United States: NFIB Small Business Optimism (cons 98.3, prev 97.8) · 12-07 08:30 ET United States: Nonfarm Productivity (cons 4.3%, prev 3.6%) · 12-08 06:00 ET United States: NFIB Small Business Optimism (cons 98.5, prev 97.8) · 12-08 08:30 ET United States: Nonfarm Productivity (cons 3.6%, prev 3.6%) · 12-09 14:00 ET United States: Fed Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-09 14:30 ET United States: FOMC Press Conference

### Nasdaq 100  `^NDX`  26,895 (2026-12-04)
**Move:** 1w +0.6% · 4w -0.4% (6th pct of 2y 4w moves) · 13w -9.0% · 52w range position 48% (lo 22,953 / hi 31,224)
**Drivers (recent corr):** US10Y +0.45 [INVERTED] · SOXX +0.96 [textbook] · HYG_TLT +0.48 [textbook] · BTC-USD +0.51 [textbook] → **in charge: SOXX** (Semis / AI capex)
**Last 20 sessions decomposed (R² 0.92, n=60):** actual -0.4% = BTC-USD -3.5% · US10Y -1.1% · HYG_TLT +0.3% · SOXX +0.3% · unexplained +3.5%
**Positioning (CFTC NASDAQ MINI, 2026-12-01, + = long Nasdaq 100):** lev funds -18,061 (-6% OI, 4w -28,134, 76th pct of 3y) · asset mgrs +82,414 (+26% OI, 4w +9,277, 75th pct of 3y)
**This week:** 12-07 06:00 ET United States: NFIB Small Business Optimism (cons 98.3, prev 97.8) · 12-07 08:30 ET United States: Nonfarm Productivity (cons 4.3%, prev 3.6%) · 12-08 06:00 ET United States: NFIB Small Business Optimism (cons 98.5, prev 97.8) · 12-08 08:30 ET United States: Nonfarm Productivity (cons 3.6%, prev 3.6%) · 12-09 14:00 ET United States: Fed Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-09 14:30 ET United States: FOMC Press Conference

### Russell 2000  `^RUT`  2,773 (2026-12-04)
**Move:** 1w +0.8% · 4w +0.7% (10th pct of 2y 4w moves) · 13w -6.8% · 52w range position 55% (lo 2,414 / hi 3,068)
**Drivers (recent corr):** US2Y +0.30 [weak] · HYG_TLT +0.31 [textbook] · ^GSPC +0.91 [textbook] → **in charge: ^GSPC** (Beta)
**Last 20 sessions decomposed (R² 0.79, n=60):** actual +0.7% = ^GSPC -1.0% · US2Y -0.9% · HYG_TLT -0.0% · unexplained +2.6%
**This week:** 12-07 06:00 ET United States: NFIB Small Business Optimism (cons 98.3, prev 97.8) · 12-07 08:30 ET United States: Nonfarm Productivity (cons 4.3%, prev 3.6%) · 12-08 06:00 ET United States: NFIB Small Business Optimism (cons 98.5, prev 97.8) · 12-08 08:30 ET United States: Nonfarm Productivity (cons 3.6%, prev 3.6%) · 12-09 14:00 ET United States: Fed Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-09 14:30 ET United States: FOMC Press Conference

### Euro Stoxx 50  `^STOXX50E`  6,202 (2026-12-04)
**Move:** 1w +1.8% · 4w +0.5% (9th pct of 2y 4w moves) · 13w -3.0% · 52w range position 67% (lo 5,501 / hi 6,551)
**Drivers (recent corr):** FR_DE (missing) · ^GSPC +0.77 [textbook] · BZ=F -0.42 [textbook] · EURUSD=X -0.34 [textbook] → **in charge: ^GSPC** (US lead)
**Last 20 sessions decomposed (R² 0.43, n=60):** actual +0.5% = BZ=F +0.6% · ^GSPC -0.5% · EURUSD=X +0.3% · unexplained +0.2%
**This week:** 12-11 05:00 ET Italy: Italian Quarterly Unemployment Rate

### CAC 40  `^FCHI`  8,347 (2026-12-04)
**Move:** 1w +2.3% · 4w +2.6% (52nd pct of 2y 4w moves) · 13w +0.8% · 52w range position 64% (lo 7,666 / hi 8,726)
**Drivers (recent corr):** FR_DE (missing) · ^STOXX50E +0.94 [textbook] → **in charge: ^STOXX50E** (European block)
**Last 20 sessions decomposed (R² 0.82, n=60):** actual +2.5% = ^STOXX50E +0.4% · unexplained +2.2%
**This week:** 12-11 05:00 ET Italy: Italian Quarterly Unemployment Rate

### DAX  `^GDAXI`  25,917 (2026-12-04)
**Move:** 1w +1.9% · 4w +0.4% (7th pct of 2y 4w moves) · 13w -0.5% · 52w range position 81% (lo 22,301 / hi 26,772)
**Drivers (recent corr):** DE10Y +0.48 [INVERTED] · ^GSPC +0.75 [textbook] → **in charge: ^GSPC** (Global risk)
**Last 20 sessions decomposed (R² 0.33, n=60):** actual +0.4% = ^GSPC -0.5% · DE10Y +0.0% · unexplained +0.9%
**This week:** 12-11 05:00 ET Italy: Italian Quarterly Unemployment Rate

### FTSE 100  `^FTSE`  10,976 (2026-12-04)
**Move:** 1w +2.6% · 4w +2.8% (68th pct of 2y 4w moves) · 13w +1.3% · 52w range position 100% (lo 9,642 / hi 10,976)
**Drivers (recent corr):** BZ=F -0.21 [weak] · GBPUSD=X +0.02 [weak] · GB10Y +0.20 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.12, n=60):** actual +2.8% = GB10Y -0.4% · BZ=F +0.3% · GBPUSD=X -0.1% · unexplained +3.0%
**This week:** 12-11 02:00 ET United Kingdom: GDP · 12-11 02:00 ET United Kingdom: Monthly GDP 3M/3M Change · 12-11 07:00 ET United Kingdom: NIESR Monthly GDP Tracker

### Nikkei 225  `^N225`  59,945 (2026-12-04)
**Move:** 1w +2.1% · 4w +4.4% (46th pct of 2y 4w moves) · 13w -7.8% · 52w range position 47% (lo 49,002 / hi 72,366)
**Drivers (recent corr):** USDJPY=X -0.23 [weak] · ^NDX +0.57 [textbook] · SOXX +0.53 [textbook] → **in charge: ^NDX** (US tech lead (prior US day))
**Last 20 sessions decomposed (R² 0.30, n=60):** actual +4.3% = ^NDX +1.4% · SOXX +0.7% · USDJPY=X -0.4% · unexplained +2.5%

### KOSPI  `^KS11`  5,242 (2026-12-04)
**Move:** 1w +6.6% · 4w +3.6% (29th pct of 2y 4w moves) · 13w -21.6% · 52w range position 24% (lo 3,995 / hi 9,115)
**Drivers (recent corr):** SOXX +0.62 [textbook] · ^NDX +0.65 [textbook] → **in charge: ^NDX** (US tech (prior US day))
**Last 20 sessions decomposed (R² 0.26, n=60):** actual +3.5% = SOXX +5.5% · ^NDX -1.1% · unexplained -0.9%
**This week:** 12-07 18:00 ET South Korea: GDP (cons 3.4%, prev 3.4%) · 12-08 18:00 ET South Korea: GDP (cons 3.4%, prev 3.4%)

### Hang Seng  `^HSI`  22,273 (2026-12-04)
**Move:** 1w -1.9% · 4w -9.0% (88th pct of 2y 4w moves) · 13w -13.2% · 52w range position 5% (lo 21,966 / hi 27,968)
**Drivers (recent corr):** ^NDX +0.09 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.00, n=60):** actual -9.5% = ^NDX +0.1% · unexplained -9.6%
**This week:** 12-07 20:30 ET China: CPI (cons 0.6%, prev 0.7%) · 12-08 20:30 ET China: CPI (cons 0.6%, prev 0.7%) · 12-09 19:00 ET Hong Kong: Interest Rate Decision

### ASX 200  `^AXJO`  9,162 (2026-12-04)
**Move:** 1w +3.7% · 4w +1.6% (35th pct of 2y 4w moves) · 13w +1.7% · 52w range position 88% (lo 8,366 / hi 9,272)
**Drivers (recent corr):** HG=F +0.63 [textbook] · ^GSPC +0.73 [textbook] → **in charge: ^GSPC** (US lead (prior US day))
**Last 20 sessions decomposed (R² 0.38, n=60):** actual +1.6% = HG=F -1.7% · ^GSPC +0.2% · unexplained +3.1%


## 7. Rates

### US 2y  `US2Y`  4.86% (2026-12-04)
**Move:** 1w +11bp · 4w +21bp (73rd pct of 2y 4w moves) · 13w +31bp · 52w range position 85% (lo 3.512 / hi 5.089)
**Drivers (recent corr):** CL=F +0.19 [weak] · ^GSPC +0.51 [textbook] → **in charge: ^GSPC** (Risk-on = fewer cuts / more hikes)
**Last 20 sessions decomposed (R² 0.15, n=60):** actual +21bp = CL=F -3bp · ^GSPC -2bp · unexplained +26bp
**Positioning (CFTC UST 2Y NOTE, 2026-12-01, + = long US 2y):** lev funds +1,174,419 (+29% OI, 4w -276,473, 2nd pct of 3y) · asset mgrs -1,619,276 (-40% OI, 4w +257,336, 84th pct of 3y)
**This week:** 12-07 06:00 ET United States: NFIB Small Business Optimism (cons 98.3, prev 97.8) · 12-07 08:30 ET United States: Nonfarm Productivity (cons 4.3%, prev 3.6%) · 12-08 06:00 ET United States: NFIB Small Business Optimism (cons 98.5, prev 97.8) · 12-08 08:30 ET United States: Nonfarm Productivity (cons 3.6%, prev 3.6%) · 12-09 14:00 ET United States: Fed Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-09 14:30 ET United States: FOMC Press Conference

### US 10y  `US10Y`  5.02% (2026-12-04)
**Move:** 1w +9bp · 4w +16bp (66th pct of 2y 4w moves) · 13w +24bp · 52w range position 79% (lo 3.962 / hi 5.311)
**Drivers (recent corr):** CL=F +0.26 [weak] · ^NDX +0.45 [INVERTED] · T10YIE (missing) · DE10Y +0.38 [textbook] → **in charge: ^NDX** (Textbook: yields up hurt stocks; + means bonds hedge stocks)
**Last 20 sessions decomposed (R² 0.24, n=60):** actual +16bp = CL=F -4bp · DE10Y +1bp · ^NDX -0bp · unexplained +20bp
**Positioning (CFTC UST 10Y NOTE, 2026-12-01, + = long US 10y):** lev funds +2,468,464 (+39% OI, 4w +206,154, 97th pct of 3y) · asset mgrs -3,246,975 (-52% OI, 4w -216,739, 2nd pct of 3y)
**This week:** 12-07 06:00 ET United States: NFIB Small Business Optimism (cons 98.3, prev 97.8) · 12-07 08:30 ET United States: Nonfarm Productivity (cons 4.3%, prev 3.6%) · 12-08 06:00 ET United States: NFIB Small Business Optimism (cons 98.5, prev 97.8) · 12-08 08:30 ET United States: Nonfarm Productivity (cons 3.6%, prev 3.6%) · 12-09 14:00 ET United States: Fed Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-09 14:30 ET United States: FOMC Press Conference

### US 30y  `US30Y`  5.38% (2026-12-04)
**Move:** 1w +5bp · 4w +12bp (51st pct of 2y 4w moves) · 13w +13bp · 52w range position 72% (lo 4.633 / hi 5.665)
**Drivers (recent corr):** US2Y +0.94 [textbook] · T10YIE (missing) → **in charge: US2Y** (Front end)
**Last 20 sessions decomposed (R² 0.78, n=60):** actual +12bp = US2Y +15bp · unexplained -3bp
**Positioning (CFTC UST BOND, 2026-12-01, + = long US 30y):** lev funds +102,561 (+5% OI, 4w -63,696, 1st pct of 3y) · asset mgrs -328,140 (-17% OI, 4w +87,239, 99th pct of 3y)
**This week:** 12-07 06:00 ET United States: NFIB Small Business Optimism (cons 98.3, prev 97.8) · 12-07 08:30 ET United States: Nonfarm Productivity (cons 4.3%, prev 3.6%) · 12-08 06:00 ET United States: NFIB Small Business Optimism (cons 98.5, prev 97.8) · 12-08 08:30 ET United States: Nonfarm Productivity (cons 3.6%, prev 3.6%) · 12-09 14:00 ET United States: Fed Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-09 14:30 ET United States: FOMC Press Conference

### Bund 10y  `DE10Y`  3.29% (2026-12-04)
**Move:** 1w -4bp · 4w +2bp (12th pct of 2y 4w moves) · 13w -8bp · 52w range position 62% (lo 2.69 / hi 3.66)
**Drivers (recent corr):** US10Y +0.38 [textbook] · BZ=F -0.11 [weak] · FR_DE (missing) → **in charge: US10Y** (US spillover)
**Last 20 sessions decomposed (R² 0.06, n=60):** actual +2bp = US10Y +3bp · BZ=F +1bp · unexplained -1bp
**This week:** 12-11 05:00 ET Italy: Italian Quarterly Unemployment Rate

### Gilt 10y  `GB10Y`  5.23% (2026-12-04)
**Move:** 1w +7bp · 4w +9bp (40th pct of 2y 4w moves) · 13w +9bp · 52w range position 78% (lo 4.352 / hi 5.478)
**Drivers (recent corr):** US10Y +0.77 [textbook] · GBPUSD=X -0.13 [weak] → **in charge: US10Y** (US spillover)
**Last 20 sessions decomposed (R² 0.40, n=60):** actual +9bp = US10Y +9bp · GBPUSD=X +1bp · unexplained -1bp
**This week:** 12-11 02:00 ET United Kingdom: GDP · 12-11 02:00 ET United Kingdom: Monthly GDP 3M/3M Change · 12-11 07:00 ET United Kingdom: NIESR Monthly GDP Tracker

### JGB 10y  `JP10Y`  2.81% (2026-12-04)
**Move:** 1w +10bp · 4w +11bp (50th pct of 2y 4w moves) · 13w -10bp · 52w range position 74% (lo 1.933 / hi 3.111)
**Drivers (recent corr):** US10Y +0.63 [textbook] · USDJPY=X +0.48 [textbook] → **in charge: US10Y** (Global duration)
**Last 20 sessions decomposed (R² 0.44, n=60):** actual +11bp = US10Y +7bp · USDJPY=X +7bp · unexplained -3bp

### Canada 10y  `CA10Y`  3.84% (2026-12-04)
**Move:** 1w +15bp · 4w +19bp (76th pct of 2y 4w moves) · 13w +7bp · 52w range position 83% (lo 3.13 / hi 3.99)
**Drivers (recent corr):** US10Y +0.92 [textbook] · CL=F +0.30 [textbook] → **in charge: US10Y** (US spillover)
**Last 20 sessions decomposed (R² 0.74, n=60):** actual +19bp = US10Y +11bp · CL=F -2bp · unexplained +10bp
**This week:** 12-09 09:45 ET Canada: BoC Interest Rate Decision (cons 2.75%, prev 2.50%) · 12-09 10:30 ET Canada: BOC Press Conference

### French spread (proxy)
_no data_


## 8. Commodities

### WTI crude  `CL=F`  83.15 (2026-12-04)
**Move:** 1w +0.1% · 4w -8.5% (65th pct of 2y 4w moves) · 13w -9.1% · 52w range position 48% (lo 55.27 / hi 112.9)
**Drivers (recent corr):** XLE +0.62 [textbook] · ^GSPC -0.32 [INVERTED] · HG=F -0.16 [weak] · DX-Y.NYB -0.02 [weak] → **in charge: XLE** (Energy equities (do they believe the move?))
**Last 20 sessions decomposed (R² 0.25, n=60):** actual -8.8% = HG=F +2.9% · XLE +1.3% · ^GSPC +0.7% · DX-Y.NYB -0.1% · unexplained -13.6%
**Positioning (CFTC WTI-PHYSICAL, 2026-12-01, + = long WTI crude):** managed money +11,962 (+1% OI, 4w -9,766, 9th pct of 3y) · producers +388,686 (+21% OI, 4w +19,339, 99th pct of 3y)
**This week:** 12-07 06:00 ET United States: NFIB Small Business Optimism (cons 98.3, prev 97.8) · 12-07 08:30 ET United States: Nonfarm Productivity (cons 4.3%, prev 3.6%) · 12-08 06:00 ET United States: NFIB Small Business Optimism (cons 98.5, prev 97.8) · 12-08 08:30 ET United States: Nonfarm Productivity (cons 3.6%, prev 3.6%) · 12-09 14:00 ET United States: Fed Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-09 14:30 ET United States: FOMC Press Conference

### Gold  `GC=F`  3,783 (2026-12-04)
**Move:** 1w +3.9% · 4w -7.2% (72nd pct of 2y 4w moves) · 13w -15.5% · 52w range position 15% (lo 3,515 / hi 5,318)
**Drivers (recent corr):** DFII10 (missing) · DX-Y.NYB +0.12 [weak] · SI=F +0.92 [textbook] · BTC-USD +0.11 [weak] → **in charge: SI=F** (Precious block)
**Last 20 sessions decomposed (R² 0.83, n=60):** actual -7.4% = SI=F -6.4% · BTC-USD +1.4% · DX-Y.NYB -0.8% · unexplained -1.7%
**Positioning (CFTC GOLD, 2026-12-01, + = long Gold):** managed money +92,294 (+26% OI, 4w -11,320, 9th pct of 3y) · producers -545 (-0% OI, 4w +8,367, 100th pct of 3y)
**This week:** 12-07 06:00 ET United States: NFIB Small Business Optimism (cons 98.3, prev 97.8) · 12-07 08:30 ET United States: Nonfarm Productivity (cons 4.3%, prev 3.6%) · 12-08 06:00 ET United States: NFIB Small Business Optimism (cons 98.5, prev 97.8) · 12-08 08:30 ET United States: Nonfarm Productivity (cons 3.6%, prev 3.6%) · 12-09 14:00 ET United States: Fed Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-09 14:30 ET United States: FOMC Press Conference

### Silver  `SI=F`  45.68 (2026-12-04)
**Move:** 1w +5.8% · 4w -11.8% (67th pct of 2y 4w moves) · 13w -30.8% · 52w range position 8% (lo 40.05 / hi 115.1)
**Drivers (recent corr):** GC=F +0.92 [textbook] · HG=F +0.88 [textbook] → **in charge: GC=F** (Gold)
**Last 20 sessions decomposed (R² 0.86, n=60):** actual -12.6% = GC=F -10.1% · HG=F -4.7% · unexplained +2.3%
**Positioning (CFTC SILVER, 2026-12-01, + = long Silver):** managed money -1,137 (-1% OI, 4w -5,172, 3rd pct of 3y) · producers -11,214 (-10% OI, 4w +1,931, 99th pct of 3y)
**This week:** 12-07 06:00 ET United States: NFIB Small Business Optimism (cons 98.3, prev 97.8) · 12-07 08:30 ET United States: Nonfarm Productivity (cons 4.3%, prev 3.6%) · 12-08 06:00 ET United States: NFIB Small Business Optimism (cons 98.5, prev 97.8) · 12-08 08:30 ET United States: Nonfarm Productivity (cons 3.6%, prev 3.6%) · 12-09 14:00 ET United States: Fed Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-09 14:30 ET United States: FOMC Press Conference

### Copper  `HG=F`  5.578 (2026-12-04)
**Move:** 1w +1.1% · 4w -10.3% (83rd pct of 2y 4w moves) · 13w -15.4% · 52w range position 22% (lo 5.24 / hi 6.804)
**Drivers (recent corr):** ^GSPC +0.59 [textbook] → **in charge: ^GSPC** (Global growth)
**Last 20 sessions decomposed (R² 0.21, n=60):** actual -10.9% = ^GSPC -0.6% · unexplained -10.2%
**Positioning (CFTC COPPER- #1, 2026-12-01, + = long Copper):** managed money +18,341 (+6% OI, 4w -16,549, 28th pct of 3y) · producers -28,547 (-10% OI, 4w +26,671, 94th pct of 3y)
**This week:** 12-07 06:00 ET United States: NFIB Small Business Optimism (cons 98.3, prev 97.8) · 12-07 08:30 ET United States: Nonfarm Productivity (cons 4.3%, prev 3.6%) · 12-07 20:30 ET China: CPI (cons 0.6%, prev 0.7%) · 12-08 06:00 ET United States: NFIB Small Business Optimism (cons 98.5, prev 97.8) · 12-08 08:30 ET United States: Nonfarm Productivity (cons 3.6%, prev 3.6%) · 12-08 20:30 ET China: CPI (cons 0.6%, prev 0.7%)

### Nat gas (US)  `NG=F`  3.584 (2026-12-04)
**Move:** 1w +2.7% · 4w +19.5% (84th pct of 2y 4w moves) · 13w +20.5% · 52w range position 21% (lo 2.523 / hi 7.46)
**Drivers (recent corr):** CL=F +0.16 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.01, n=60):** actual +17.9% = CL=F -0.9% · unexplained +18.7%
**Positioning (CFTC NAT GAS NYME, 2026-12-01, + = long Nat gas (US)):** managed money -250,649 (-16% OI, 4w -25,290, 1st pct of 3y) · producers +20,638 (+1% OI, 4w +21,056, 97th pct of 3y)
**This week:** 12-07 06:00 ET United States: NFIB Small Business Optimism (cons 98.3, prev 97.8) · 12-07 08:30 ET United States: Nonfarm Productivity (cons 4.3%, prev 3.6%) · 12-08 06:00 ET United States: NFIB Small Business Optimism (cons 98.5, prev 97.8) · 12-08 08:30 ET United States: Nonfarm Productivity (cons 3.6%, prev 3.6%) · 12-09 14:00 ET United States: Fed Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-09 14:30 ET United States: FOMC Press Conference


## 9. Crypto

### Bitcoin  `BTC-USD`  45,358 (2026-12-04)
**Move:** 1w -24.2% · 4w -40.1% (100th pct of 2y 4w moves) · 13w -43.1% · 52w range position 0% (lo 45,358 / hi 96,929)
**Drivers (recent corr):** ^NDX +0.51 [textbook] · DX-Y.NYB +0.19 [weak] · GC=F +0.11 [weak] → **in charge: ^NDX** (Tech / speculation)
**Last 20 sessions decomposed (R² 0.29, n=60):** actual -51.3% = DX-Y.NYB -2.8% · GC=F +2.0% · ^NDX -0.3% · unexplained -50.1%
**Positioning (CFTC BITCOIN, 2026-12-01, + = long Bitcoin):** lev funds -868 (-5% OI, 4w +1,723, 100th pct of 3y) · asset mgrs +963 (+6% OI, 4w -1,440, 1st pct of 3y)
**This week:** 12-07 06:00 ET United States: NFIB Small Business Optimism (cons 98.3, prev 97.8) · 12-07 08:30 ET United States: Nonfarm Productivity (cons 4.3%, prev 3.6%) · 12-08 06:00 ET United States: NFIB Small Business Optimism (cons 98.5, prev 97.8) · 12-08 08:30 ET United States: Nonfarm Productivity (cons 3.6%, prev 3.6%) · 12-09 14:00 ET United States: Fed Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-09 14:30 ET United States: FOMC Press Conference


# Market Review Data Pack: 2026-12-16

Fetched 2026-12-16T09:57:50+00:00. Descriptive numbers for the weekly review (read with `education/market_reviews/PLAYBOOK.md`). Correlations are of daily moves: last 20 sessions vs the 60 before. They are noisy; a flip is a question, not a signal.

**Data notes:** fred DGS2: The read operation timed out · fred DFII10: The read operation timed out · fred T10YIE: The read operation timed out · fred BAMLH0A0HYM2: The read operation timed out · fred BAMLC0A0CM: The read operation timed out · FRED DGS2 missing: US 2y = US 5y stand-in for this run · No local OAT/Bund futures: French spread proxy unavailable

## 1. Regime gauges: which story is the market trading?

| Pair | Recent | Before | Textbook sign | Status | What it means |
|---|---|---|---|---|---|
| CL=F vs US10Y | +0.24 | +0.06 | + | weak | Oil vs yields: + = oil is an inflation story; - = oil is a growth tax (2008-style) |
| ^NDX vs US10Y | +0.55 | +0.21 | − | INVERTED | Stocks vs yields: - = rates drive stocks; + = growth scare, bonds hedge stocks |
| HYG_TLT vs ^NDX | +0.62 | +0.33 | + | textbook | Credit vs tech: high + = credit and equities are one trade (credit stress leading) |
| DX-Y.NYB vs ^GSPC | +0.14 | -0.06 | − | weak | Dollar vs stocks: - = safe-haven dollar; ~0/+ = "sell America" or liquidity dash |
| AUDUSD=X vs ^NDX | +0.23 | +0.43 | + | weak | Aussie vs tech: near 0 = AUD trading commodities not risk |
| BTC-USD vs ^NDX | +0.45 | +0.61 | + | textbook | Bitcoin vs tech: high = one liquidity complex |
| XLE vs CL=F | +0.72 | +0.36 | + | textbook | Energy stocks vs oil: falling = equity investors fade the oil move |
| USDJPY=X vs US10Y | +0.33 | +0.35 | + | textbook | Yen vs yields: high = yen is a pure rates trade |

Equity vol vs bond vol: VIX 24.2 (1y pct 89) · MOVE 92 (1y pct 77). When bond vol leads equity vol, the stress is in rates/credit first.

## 2. G10 FX

### EURUSD  `EURUSD=X`  1.072 (2026-12-16)
**Move:** 1w -1.5% · 4w -2.3% (77th pct of 2y 4w moves) · 13w -6.5% · 52w range position 0% (lo 1.072 / hi 1.202)
**Drivers (recent corr):** US_EA2 -0.21 [weak] · US_DE10 -0.15 [weak] · FR_DE (missing) · ^STOXX50E -0.09 [weak] · BZ=F +0.07 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.03, n=60):** actual -2.3% = BZ=F +0.1% · US_DE10 +0.1% · US_EA2 +0.0% · ^STOXX50E +0.0% · unexplained -2.5%
**Positioning (CFTC EURO FX, 2026-12-08, + = long EURUSD):** lev funds -81,580 (-9% OI, 4w -9,904, 1st pct of 3y) · asset mgrs +241,488 (+26% OI, 4w +76,011, 29th pct of 3y)
**This week:** 12-17 05:00 ET Euro Zone: Core CPI (cons 2.4%, prev 2.6%) · 12-17 05:00 ET Euro Zone: CPI (cons 3.7%, prev 4.0%) · 12-17 08:15 ET Euro Zone: Deposit Facility Rate (cons 2.75%, prev 2.50%) · 12-17 08:15 ET Euro Zone: ECB Monetary Policy Statement · 12-17 08:15 ET Euro Zone: ECB Interest Rate Decision (cons 2.90%, prev 2.65%) · 12-17 08:45 ET Euro Zone: ECB Press Conference

### USDJPY  `USDJPY=X`  162.1 (2026-12-16)
**Move:** 1w +0.6% · 4w +1.7% (62nd pct of 2y 4w moves) · 13w +3.9% · 52w range position 84% (lo 152.5 / hi 163.9)
**Drivers (recent corr):** US10Y +0.33 [textbook] · US_JP10 +0.34 [textbook] · ^NDX -0.16 [weak] · ^VIX +0.19 [weak] → **in charge: US_JP10** (US-Japan 10y gap)
**Last 20 sessions decomposed (R² 0.17, n=60):** actual +1.7% = US10Y -0.4% · ^NDX -0.2% · US_JP10 -0.0% · ^VIX -0.0% · unexplained +2.3%
**Positioning (CFTC JAPANESE YEN, 2026-12-08, + = long USDJPY):** lev funds +644 (+0% OI, 4w -16,211, 16th pct of 3y) · asset mgrs +28,857 (+6% OI, 4w +119,201, 72nd pct of 3y)
**This week:** 12-17 18:30 ET Japan: National Core CPI (cons 2.6%, prev 2.2%) · 12-17 22:00 ET Japan: BoJ Monetary Policy Statement · 12-17 22:00 ET Japan: BoJ Interest Rate Decision (cons 1.50%, prev 1.25%) · 12-18 01:30 ET Japan: BoJ Press Conference · 12-22 18:50 ET Japan: Monetary Policy Meeting Minutes · 12-23 08:30 ET United States: Core PCE Price Index

### GBPUSD  `GBPUSD=X`  1.278 (2026-12-16)
**Move:** 1w -2.1% · 4w -2.8% (92nd pct of 2y 4w moves) · 13w -4.5% · 52w range position 0% (lo 1.278 / hi 1.383)
**Drivers (recent corr):** US_GB10 -0.07 [weak] · GB10Y -0.15 [weak] · ^GSPC +0.10 [weak] · EURUSD=X +0.88 [textbook] → **in charge: EURUSD=X** (European block move)
**Last 20 sessions decomposed (R² 0.75, n=60):** actual -2.8% = EURUSD=X -2.0% · ^GSPC -0.2% · US_GB10 -0.1% · GB10Y +0.1% · unexplained -0.6%
**Positioning (CFTC BRITISH POUND, 2026-12-08, + = long GBPUSD):** lev funds +7,144 (+2% OI, 4w -27,351, 7th pct of 3y) · asset mgrs -57,908 (-18% OI, 4w +48,052, 55th pct of 3y)
**This week:** 12-17 07:00 ET United Kingdom: BoE Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-17 07:00 ET United Kingdom: BoE MPC Meeting Minutes · 12-18 02:00 ET United Kingdom: Core Retail Sales (cons 2.6%, prev 2.5%) · 12-18 02:00 ET United Kingdom: Retail Sales (cons -0.3%, prev 0.7%) · 12-22 02:00 ET United Kingdom: GDP (cons 0.7%, prev 0.5%) · 12-23 08:30 ET United States: Core PCE Price Index

### USDCAD  `USDCAD=X`  1.446 (2026-12-16)
**Move:** 1w +1.2% · 4w +0.9% (43rd pct of 2y 4w moves) · 13w +3.3% · 52w range position 100% (lo 1.349 / hi 1.446)
**Drivers (recent corr):** CL=F -0.33 [textbook] · US_CA2 +0.53 [textbook] · ^GSPC -0.12 [weak] → **in charge: US_CA2** (US-Canada 2y rate gap)
**Last 20 sessions decomposed (R² 0.21, n=60):** actual +0.9% = ^GSPC +0.2% · CL=F +0.1% · US_CA2 -0.1% · unexplained +0.6%
**Positioning (CFTC CANADIAN DOLLAR, 2026-12-08, + = long USDCAD):** lev funds +57,469 (+16% OI, 4w -10,736, 55th pct of 3y) · asset mgrs +78,500 (+22% OI, 4w +92,980, 63rd pct of 3y)
**This week:** 12-18 08:30 ET Canada: Core Retail Sales (cons -1.1%, prev 1.0%) · 12-18 08:30 ET Canada: Retail Sales · 12-23 08:30 ET United States: Core PCE Price Index · 12-23 08:30 ET United States: Core PCE Prices (cons 2.50%, prev 3.30%) · 12-23 08:30 ET United States: GDP (cons 4.3%, prev 2.2%) · 12-23 08:30 ET United States: GDP Price Index (cons 1.8%, prev 6.1%)

### AUDUSD  `AUDUSD=X`  0.6409 (2026-12-16)
**Move:** 1w -2.9% · 4w -4.5% (94th pct of 2y 4w moves) · 13w -9.6% · 52w range position 0% (lo 0.6409 / hi 0.7255)
**Drivers (recent corr):** HG=F +0.27 [weak] · ^NDX +0.23 [weak] · GC=F +0.06 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.15, n=60):** actual -4.6% = HG=F -0.5% · ^NDX -0.3% · GC=F +0.1% · unexplained -4.0%
**Positioning (CFTC AUSTRALIAN DOLLAR, 2026-12-08, + = long AUDUSD):** lev funds +8,728 (+2% OI, 4w -42,091, 62nd pct of 3y) · asset mgrs -69,971 (-14% OI, 4w +87,236, 20th pct of 3y)
**This week:** 12-21 19:30 ET Australia: RBA Meeting Minutes · 12-23 08:30 ET United States: Core PCE Price Index · 12-23 08:30 ET United States: Core PCE Prices (cons 2.50%, prev 3.30%) · 12-23 08:30 ET United States: GDP (cons 4.3%, prev 2.2%) · 12-23 08:30 ET United States: GDP Price Index (cons 1.8%, prev 6.1%) · 12-23 08:30 ET United States: GDP Sales (cons 2.6%, prev 2.8%)

### NZDUSD  `NZDUSD=X`  0.5341 (2026-12-16)
**Move:** 1w -1.8% · 4w -2.7% (72nd pct of 2y 4w moves) · 13w -6.6% · 52w range position 0% (lo 0.5341 / hi 0.6076)
**Drivers (recent corr):** AUDUSD=X +0.69 [textbook] · ^GSPC +0.05 [weak] · US2Y -0.20 [weak] → **in charge: AUDUSD=X** (Antipodean block)
**Last 20 sessions decomposed (R² 0.40, n=60):** actual -2.7% = AUDUSD=X -2.8% · US2Y +0.2% · ^GSPC -0.1% · unexplained -0.1%
**Positioning (CFTC NZ DOLLAR, 2026-12-08, + = long NZDUSD):** lev funds -22,214 (-11% OI, 4w +2,618, 11th pct of 3y) · asset mgrs -40,129 (-20% OI, 4w +899, 26th pct of 3y)
**This week:** 12-23 08:30 ET United States: Core PCE Price Index · 12-23 08:30 ET United States: Core PCE Prices (cons 2.50%, prev 3.30%) · 12-23 08:30 ET United States: GDP (cons 4.3%, prev 2.2%) · 12-23 08:30 ET United States: GDP Price Index (cons 1.8%, prev 6.1%) · 12-23 08:30 ET United States: GDP Sales (cons 2.6%, prev 2.8%) · 12-23 08:30 ET United States: PCE Price index

### USDCHF  `USDCHF=X`  0.8711 (2026-12-16)
**Move:** 1w +2.1% · 4w +3.3% (90th pct of 2y 4w moves) · 13w +5.5% · 52w range position 100% (lo 0.7632 / hi 0.8711)
**Drivers (recent corr):** US10Y +0.31 [textbook] · ^VIX +0.18 [weak] · GC=F +0.06 [weak] → **in charge: US10Y** (US yields)
**Last 20 sessions decomposed (R² 0.21, n=60):** actual +3.2% = US10Y -0.7% · ^VIX -0.0% · GC=F -0.0% · unexplained +4.0%
**Positioning (CFTC SWISS FRANC, 2026-12-08, + = long USDCHF):** lev funds +11,754 (+8% OI, 4w -4,316, 75th pct of 3y) · asset mgrs +26,195 (+19% OI, 4w +13,026, 38th pct of 3y)
**This week:** 12-23 08:30 ET United States: Core PCE Price Index · 12-23 08:30 ET United States: Core PCE Prices (cons 2.50%, prev 3.30%) · 12-23 08:30 ET United States: GDP (cons 4.3%, prev 2.2%) · 12-23 08:30 ET United States: GDP Price Index (cons 1.8%, prev 6.1%) · 12-23 08:30 ET United States: GDP Sales (cons 2.6%, prev 2.8%) · 12-23 08:30 ET United States: PCE Price index


## 3. G10 crosses

### AUDNZD  `AUDNZD=X`  1.2 (2026-12-16)
**Move:** 1w -1.1% · 4w -1.9% (83rd pct of 2y 4w moves) · 13w -3.2% · 52w range position 51% (lo 1.144 / hi 1.254)
**Drivers (recent corr):** HG=F +0.38 [textbook] · ^AXJO +0.21 [weak] → **in charge: HG=F** (Metals (AUD) vs dairy (NZD))
**Last 20 sessions decomposed (R² 0.05, n=60):** actual -1.9% = HG=F -0.3% · ^AXJO +0.0% · unexplained -1.6%
**This week:** 12-21 19:30 ET Australia: RBA Meeting Minutes

### EURGBP  `EURGBP=X`  0.8388 (2026-12-16)
**Move:** 1w +0.5% · 4w +0.5% (37th pct of 2y 4w moves) · 13w -2.1% · 52w range position 14% (lo 0.8324 / hi 0.8779)
**Drivers (recent corr):** GB10Y +0.09 [weak] · FR_DE (missing) → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.01, n=60):** actual +0.5% = GB10Y +0.1% · unexplained +0.4%
**This week:** 12-17 05:00 ET Euro Zone: Core CPI (cons 2.4%, prev 2.6%) · 12-17 05:00 ET Euro Zone: CPI (cons 3.7%, prev 4.0%) · 12-17 07:00 ET United Kingdom: BoE Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-17 07:00 ET United Kingdom: BoE MPC Meeting Minutes · 12-17 08:15 ET Euro Zone: Deposit Facility Rate (cons 2.75%, prev 2.50%) · 12-17 08:15 ET Euro Zone: ECB Monetary Policy Statement

### EURCHF  `EURCHF=X`  0.9338 (2026-12-16)
**Move:** 1w +0.5% · 4w +0.9% (65th pct of 2y 4w moves) · 13w -1.3% · 52w range position 71% (lo 0.9023 / hi 0.9466)
**Drivers (recent corr):** ^STOXX50E +0.00 [weak] · FR_DE (missing) · ^VIX +0.32 [INVERTED] → **in charge: ^VIX** (Haven flows)
**Last 20 sessions decomposed (R² 0.05, n=60):** actual +0.9% = ^STOXX50E -0.2% · ^VIX -0.0% · unexplained +1.2%
**This week:** 12-17 05:00 ET Euro Zone: Core CPI (cons 2.4%, prev 2.6%) · 12-17 05:00 ET Euro Zone: CPI (cons 3.7%, prev 4.0%) · 12-17 08:15 ET Euro Zone: Deposit Facility Rate (cons 2.75%, prev 2.50%) · 12-17 08:15 ET Euro Zone: ECB Monetary Policy Statement · 12-17 08:15 ET Euro Zone: ECB Interest Rate Decision (cons 2.90%, prev 2.65%) · 12-17 08:45 ET Euro Zone: ECB Press Conference


## 4. EM FX

### USDMXN  `USDMXN=X`  19.9 (2026-12-16)
**Move:** 1w +0.7% · 4w +5.6% (95th pct of 2y 4w moves) · 13w +15.4% · 52w range position 97% (lo 16.89 / hi 20)
**Drivers (recent corr):** ^VIX +0.21 [weak] · ^GSPC -0.16 [weak] · CL=F -0.01 [weak] · USDBRL=X +0.19 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.12, n=60):** actual +5.4% = ^GSPC +0.8% · CL=F -0.6% · USDBRL=X -0.1% · ^VIX +0.0% · unexplained +5.3%
**Positioning (CFTC MEXICAN PESO, 2026-12-08, + = long USDMXN):** lev funds -54,727 (-16% OI, 4w +13,292, 27th pct of 3y) · asset mgrs +35,808 (+11% OI, 4w -5,301, 97th pct of 3y)
**This week:** 12-23 08:30 ET United States: Core PCE Price Index · 12-23 08:30 ET United States: Core PCE Prices (cons 2.50%, prev 3.30%) · 12-23 08:30 ET United States: GDP (cons 4.3%, prev 2.2%) · 12-23 08:30 ET United States: GDP Price Index (cons 1.8%, prev 6.1%) · 12-23 08:30 ET United States: GDP Sales (cons 2.6%, prev 2.8%) · 12-23 08:30 ET United States: PCE Price index

### USDBRL  `USDBRL=X`  5.789 (2026-12-16)
**Move:** 1w +2.0% · 4w -1.6% (42nd pct of 2y 4w moves) · 13w +12.4% · 52w range position 86% (lo 4.906 / hi 5.933)
**Drivers (recent corr):** ^VIX +0.26 [weak] · HG=F -0.02 [weak] · EWZ -0.34 [textbook] → **in charge: EWZ** (Brazil equities (local flows))
**Last 20 sessions decomposed (R² 0.67, n=60):** actual -1.6% = EWZ +0.2% · HG=F -0.1% · ^VIX -0.0% · unexplained -1.7%
**Positioning (CFTC BRAZILIAN REAL, 2026-12-08, + = long USDBRL):** lev funds -7,402 (-10% OI, 4w +23,378, 30th pct of 3y) · asset mgrs -25,406 (-33% OI, 4w +14,574, 68th pct of 3y)
**This week:** 12-23 08:30 ET United States: Core PCE Price Index · 12-23 08:30 ET United States: Core PCE Prices (cons 2.50%, prev 3.30%) · 12-23 08:30 ET United States: GDP (cons 4.3%, prev 2.2%) · 12-23 08:30 ET United States: GDP Price Index (cons 1.8%, prev 6.1%) · 12-23 08:30 ET United States: GDP Sales (cons 2.6%, prev 2.8%) · 12-23 08:30 ET United States: PCE Price index

### USDZAR  `USDZAR=X`  17.66 (2026-12-16)
**Move:** 1w +1.8% · 4w +2.3% (64th pct of 2y 4w moves) · 13w +7.8% · 52w range position 100% (lo 15.71 / hi 17.66)
**Drivers (recent corr):** GC=F -0.40 [textbook] · ^VIX +0.51 [textbook] · HG=F -0.35 [textbook] → **in charge: ^VIX** (Carry / risk)
**Last 20 sessions decomposed (R² 0.21, n=60):** actual +2.2% = HG=F +0.4% · GC=F +0.1% · ^VIX -0.0% · unexplained +1.7%
**Positioning (CFTC SO AFRICAN RAND, 2026-12-08, + = long USDZAR):** lev funds -14,926 (-35% OI, 4w -9,288, 1st pct of 3y) · asset mgrs -8,337 (-20% OI, 4w +5,818, 67th pct of 3y)
**This week:** 12-23 08:30 ET United States: Core PCE Price Index · 12-23 08:30 ET United States: Core PCE Prices (cons 2.50%, prev 3.30%) · 12-23 08:30 ET United States: GDP (cons 4.3%, prev 2.2%) · 12-23 08:30 ET United States: GDP Price Index (cons 1.8%, prev 6.1%) · 12-23 08:30 ET United States: GDP Sales (cons 2.6%, prev 2.8%) · 12-23 08:30 ET United States: PCE Price index

### USDKRW  `USDKRW=X`  1,356 (2026-12-16)
**Move:** 1w +3.0% · 4w +1.9% (62nd pct of 2y 4w moves) · 13w -1.5% · 52w range position 19% (lo 1,312 / hi 1,552)
**Drivers (recent corr):** ^KS11 -0.19 [weak] · SOXX -0.03 [weak] · DX-Y.NYB +0.01 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.04, n=60):** actual +1.9% = DX-Y.NYB +0.3% · SOXX +0.2% · ^KS11 +0.0% · unexplained +1.3%
**This week:** 12-23 08:30 ET United States: Core PCE Price Index · 12-23 08:30 ET United States: Core PCE Prices (cons 2.50%, prev 3.30%) · 12-23 08:30 ET United States: GDP (cons 4.3%, prev 2.2%) · 12-23 08:30 ET United States: GDP Price Index (cons 1.8%, prev 6.1%) · 12-23 08:30 ET United States: GDP Sales (cons 2.6%, prev 2.8%) · 12-23 08:30 ET United States: PCE Price index


## 5. CE3 FX

### EURCZK  `EURCZK=X`  24.52 (2026-12-16)
**Move:** 1w +0.4% · 4w +0.6% (74th pct of 2y 4w moves) · 13w +0.9% · 52w range position 98% (lo 24.07 / hi 24.53)
**Drivers (recent corr):** ^STOXX50E -0.23 [weak] · EURPLN=X +0.61 [textbook] → **in charge: EURPLN=X** (CE3 block)
**Last 20 sessions decomposed (R² 0.34, n=60):** actual +0.6% = EURPLN=X +0.3% · ^STOXX50E +0.0% · unexplained +0.3%
**This week:** 12-17 05:00 ET Euro Zone: Core CPI (cons 2.4%, prev 2.6%) · 12-17 05:00 ET Euro Zone: CPI (cons 3.7%, prev 4.0%) · 12-17 08:15 ET Euro Zone: Deposit Facility Rate (cons 2.75%, prev 2.50%) · 12-17 08:15 ET Euro Zone: ECB Monetary Policy Statement · 12-17 08:15 ET Euro Zone: ECB Interest Rate Decision (cons 2.90%, prev 2.65%) · 12-17 08:45 ET Euro Zone: ECB Press Conference

### EURPLN  `EURPLN=X`  4.466 (2026-12-16)
**Move:** 1w +0.6% · 4w +1.3% (86th pct of 2y 4w moves) · 13w +2.5% · 52w range position 96% (lo 4.197 / hi 4.478)
**Drivers (recent corr):** ^STOXX50E -0.31 [textbook] · ^VIX +0.30 [weak] → **in charge: ^STOXX50E** (European risk)
**Last 20 sessions decomposed (R² 0.13, n=60):** actual +1.3% = ^STOXX50E +0.1% · ^VIX -0.0% · unexplained +1.1%
**This week:** 12-17 05:00 ET Euro Zone: Core CPI (cons 2.4%, prev 2.6%) · 12-17 05:00 ET Euro Zone: CPI (cons 3.7%, prev 4.0%) · 12-17 08:15 ET Euro Zone: Deposit Facility Rate (cons 2.75%, prev 2.50%) · 12-17 08:15 ET Euro Zone: ECB Monetary Policy Statement · 12-17 08:15 ET Euro Zone: ECB Interest Rate Decision (cons 2.90%, prev 2.65%) · 12-17 08:45 ET Euro Zone: ECB Press Conference


## 6. Equities

### S&P 500  `^GSPC`  6,985 (2026-12-16)
**Move:** 1w -3.8% · 4w -4.6% (79th pct of 2y 4w moves) · 13w -7.5% · 52w range position 43% (lo 6,344 / hi 7,819)
**Drivers (recent corr):** US10Y +0.52 [INVERTED] · HYG_TLT +0.62 [textbook] · DX-Y.NYB +0.14 [weak] · CL=F -0.31 [textbook] · ^VIX -0.97 [textbook] → **in charge: ^VIX** (Vol)
**Last 20 sessions decomposed (R² 0.92, n=60):** actual -4.7% = HYG_TLT -0.8% · US10Y +0.3% · ^VIX +0.1% · DX-Y.NYB -0.1% · CL=F -0.0% · unexplained -4.3%
**Positioning (CFTC E-MINI S&P 500, 2026-12-08, + = long S&P 500):** lev funds -228,878 (-11% OI, 4w +74,182, 96th pct of 3y) · asset mgrs +929,881 (+43% OI, 4w +15,751, 48th pct of 3y)
**This week:** 12-23 08:30 ET United States: Core PCE Price Index · 12-23 08:30 ET United States: Core PCE Prices (cons 2.50%, prev 3.30%) · 12-23 08:30 ET United States: GDP (cons 4.3%, prev 2.2%) · 12-23 08:30 ET United States: GDP Price Index (cons 1.8%, prev 6.1%) · 12-23 08:30 ET United States: GDP Sales (cons 2.6%, prev 2.8%) · 12-23 08:30 ET United States: PCE Price index

### Nasdaq 100  `^NDX`  25,952 (2026-12-16)
**Move:** 1w -3.4% · 4w -4.3% (62nd pct of 2y 4w moves) · 13w -10.3% · 52w range position 36% (lo 22,953 / hi 31,224)
**Drivers (recent corr):** US10Y +0.55 [INVERTED] · SOXX +0.95 [textbook] · HYG_TLT +0.62 [textbook] · BTC-USD +0.45 [textbook] → **in charge: SOXX** (Semis / AI capex)
**Last 20 sessions decomposed (R² 0.92, n=60):** actual -4.4% = SOXX -3.8% · HYG_TLT -2.0% · BTC-USD -1.7% · US10Y +1.2% · unexplained +1.9%
**Positioning (CFTC NASDAQ MINI, 2026-12-08, + = long Nasdaq 100):** lev funds -830 (-0% OI, 4w -14,797, 91st pct of 3y) · asset mgrs +81,644 (+28% OI, 4w +8,859, 72nd pct of 3y)
**This week:** 12-23 08:30 ET United States: Core PCE Price Index · 12-23 08:30 ET United States: Core PCE Prices (cons 2.50%, prev 3.30%) · 12-23 08:30 ET United States: GDP (cons 4.3%, prev 2.2%) · 12-23 08:30 ET United States: GDP Price Index (cons 1.8%, prev 6.1%) · 12-23 08:30 ET United States: GDP Sales (cons 2.6%, prev 2.8%) · 12-23 08:30 ET United States: PCE Price index

### Russell 2000  `^RUT`  2,621 (2026-12-16)
**Move:** 1w -4.2% · 4w -3.5% (48th pct of 2y 4w moves) · 13w -8.3% · 52w range position 32% (lo 2,414 / hi 3,068)
**Drivers (recent corr):** US2Y +0.48 [INVERTED] · HYG_TLT +0.56 [textbook] · ^GSPC +0.92 [textbook] → **in charge: ^GSPC** (Beta)
**Last 20 sessions decomposed (R² 0.81, n=60):** actual -3.5% = ^GSPC -4.7% · US2Y +0.6% · HYG_TLT +0.4% · unexplained +0.2%
**This week:** 12-23 08:30 ET United States: Core PCE Price Index · 12-23 08:30 ET United States: Core PCE Prices (cons 2.50%, prev 3.30%) · 12-23 08:30 ET United States: GDP (cons 4.3%, prev 2.2%) · 12-23 08:30 ET United States: GDP Price Index (cons 1.8%, prev 6.1%) · 12-23 08:30 ET United States: GDP Sales (cons 2.6%, prev 2.8%) · 12-23 08:30 ET United States: PCE Price index

### Euro Stoxx 50  `^STOXX50E`  5,971 (2026-12-16)
**Move:** 1w -3.9% · 4w -3.0% (57th pct of 2y 4w moves) · 13w -4.7% · 52w range position 45% (lo 5,501 / hi 6,551)
**Drivers (recent corr):** FR_DE (missing) · ^GSPC +0.71 [textbook] · BZ=F -0.27 [weak] · EURUSD=X -0.09 [weak] → **in charge: ^GSPC** (US lead)
**Last 20 sessions decomposed (R² 0.39, n=60):** actual -3.0% = ^GSPC -2.2% · BZ=F +0.7% · EURUSD=X +0.0% · unexplained -1.6%
**This week:** 12-17 05:00 ET Euro Zone: Core CPI (cons 2.4%, prev 2.6%) · 12-17 05:00 ET Euro Zone: CPI (cons 3.7%, prev 4.0%) · 12-17 08:15 ET Euro Zone: Deposit Facility Rate (cons 2.75%, prev 2.50%) · 12-17 08:15 ET Euro Zone: ECB Monetary Policy Statement · 12-17 08:15 ET Euro Zone: ECB Interest Rate Decision (cons 2.90%, prev 2.65%) · 12-17 08:45 ET Euro Zone: ECB Press Conference

### CAC 40  `^FCHI`  8,047 (2026-12-16)
**Move:** 1w -3.9% · 4w -1.2% (28th pct of 2y 4w moves) · 13w -1.1% · 52w range position 36% (lo 7,666 / hi 8,726)
**Drivers (recent corr):** FR_DE (missing) · ^STOXX50E +0.92 [textbook] → **in charge: ^STOXX50E** (European block)
**Last 20 sessions decomposed (R² 0.81, n=60):** actual -1.2% = ^STOXX50E -2.3% · unexplained +1.1%
**This week:** 12-17 05:00 ET Euro Zone: Core CPI (cons 2.4%, prev 2.6%) · 12-17 05:00 ET Euro Zone: CPI (cons 3.7%, prev 4.0%) · 12-17 08:15 ET Euro Zone: Deposit Facility Rate (cons 2.75%, prev 2.50%) · 12-17 08:15 ET Euro Zone: ECB Monetary Policy Statement · 12-17 08:15 ET Euro Zone: ECB Interest Rate Decision (cons 2.90%, prev 2.65%) · 12-17 08:45 ET Euro Zone: ECB Press Conference

### DAX  `^GDAXI`  24,959 (2026-12-16)
**Move:** 1w -3.9% · 4w -3.0% (57th pct of 2y 4w moves) · 13w -2.3% · 52w range position 59% (lo 22,301 / hi 26,772)
**Drivers (recent corr):** DE10Y +0.46 [INVERTED] · ^GSPC +0.68 [textbook] → **in charge: ^GSPC** (Global risk)
**Last 20 sessions decomposed (R² 0.32, n=60):** actual -3.1% = ^GSPC -2.2% · DE10Y -0.4% · unexplained -0.5%
**This week:** 12-17 05:00 ET Euro Zone: Core CPI (cons 2.4%, prev 2.6%) · 12-17 05:00 ET Euro Zone: CPI (cons 3.7%, prev 4.0%) · 12-17 08:15 ET Euro Zone: Deposit Facility Rate (cons 2.75%, prev 2.50%) · 12-17 08:15 ET Euro Zone: ECB Monetary Policy Statement · 12-17 08:15 ET Euro Zone: ECB Interest Rate Decision (cons 2.90%, prev 2.65%) · 12-17 08:45 ET Euro Zone: ECB Press Conference

### FTSE 100  `^FTSE`  10,535 (2026-12-16)
**Move:** 1w -4.0% · 4w -0.2% (5th pct of 2y 4w moves) · 13w -1.4% · 52w range position 63% (lo 9,774 / hi 10,978)
**Drivers (recent corr):** BZ=F -0.01 [weak] · GBPUSD=X +0.12 [weak] · GB10Y +0.26 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.06, n=60):** actual -0.2% = GBPUSD=X -0.8% · GB10Y +0.7% · BZ=F +0.5% · unexplained -0.5%
**This week:** 12-17 07:00 ET United Kingdom: BoE Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-17 07:00 ET United Kingdom: BoE MPC Meeting Minutes · 12-18 02:00 ET United Kingdom: Core Retail Sales (cons 2.6%, prev 2.5%) · 12-18 02:00 ET United Kingdom: Retail Sales (cons -0.3%, prev 0.7%) · 12-22 02:00 ET United Kingdom: GDP (cons 0.7%, prev 0.5%)

### Nikkei 225  `^N225`  58,033 (2026-12-16)
**Move:** 1w -2.2% · 4w -1.7% (17th pct of 2y 4w moves) · 13w -9.2% · 52w range position 39% (lo 49,002 / hi 72,366)
**Drivers (recent corr):** USDJPY=X -0.50 [INVERTED] · ^NDX +0.57 [textbook] · SOXX +0.51 [textbook] → **in charge: ^NDX** (US tech lead (prior US day))
**Last 20 sessions decomposed (R² 0.32, n=60):** actual -1.7% = ^NDX -1.6% · USDJPY=X -0.9% · SOXX -0.8% · unexplained +1.5%
**This week:** 12-17 18:30 ET Japan: National Core CPI (cons 2.6%, prev 2.2%) · 12-17 22:00 ET Japan: BoJ Monetary Policy Statement · 12-17 22:00 ET Japan: BoJ Interest Rate Decision (cons 1.50%, prev 1.25%) · 12-18 01:30 ET Japan: BoJ Press Conference · 12-22 18:50 ET Japan: Monetary Policy Meeting Minutes

### KOSPI  `^KS11`  5,040 (2026-12-16)
**Move:** 1w -4.2% · 4w -0.5% (7th pct of 2y 4w moves) · 13w -25.0% · 52w range position 20% (lo 3,995 / hi 9,115)
**Drivers (recent corr):** SOXX +0.59 [textbook] · ^NDX +0.65 [textbook] → **in charge: ^NDX** (US tech (prior US day))
**Last 20 sessions decomposed (R² 0.25, n=60):** actual -0.5% = SOXX -3.9% · ^NDX +0.6% · unexplained +2.7%

### Hang Seng  `^HSI`  21,957 (2026-12-16)
**Move:** 1w -2.2% · 4w -5.7% (74th pct of 2y 4w moves) · 13w -11.2% · 52w range position 0% (lo 21,957 / hi 27,968)
**Drivers (recent corr):** ^NDX +0.01 [weak] → **no clear driver** (every |corr| < 0.3: drivers cancel or something off-list is moving it)
**Last 20 sessions decomposed (R² 0.00, n=60):** actual -5.9% = ^NDX -0.0% · unexplained -5.9%
**This week:** 12-17 03:30 ET Hong Kong: Unemployment Rate · 12-21 03:30 ET Hong Kong: CPI

### ASX 200  `^AXJO`  8,722 (2026-12-16)
**Move:** 1w -4.0% · 4w -1.1% (24th pct of 2y 4w moves) · 13w +0.3% · 52w range position 39% (lo 8,366 / hi 9,272)
**Drivers (recent corr):** HG=F +0.50 [textbook] · ^GSPC +0.67 [textbook] → **in charge: ^GSPC** (US lead (prior US day))
**Last 20 sessions decomposed (R² 0.37, n=60):** actual -1.1% = HG=F -1.7% · ^GSPC -1.4% · unexplained +2.0%
**This week:** 12-21 19:30 ET Australia: RBA Meeting Minutes


## 7. Rates

### US 2y  `US2Y`  4.70% (2026-12-16)
**Move:** 1w -7bp · 4w -18bp (67th pct of 2y 4w moves) · 13w -15bp · 52w range position 76% (lo 3.512 / hi 5.089)
**Drivers (recent corr):** CL=F +0.17 [weak] · ^GSPC +0.60 [textbook] → **in charge: ^GSPC** (Risk-on = fewer cuts / more hikes)
**Last 20 sessions decomposed (R² 0.19, n=60):** actual -18bp = ^GSPC -10bp · CL=F -2bp · unexplained -6bp
**Positioning (CFTC UST 2Y NOTE, 2026-12-08, + = long US 2y):** lev funds +1,123,673 (+28% OI, 4w -381,531, 1st pct of 3y) · asset mgrs -1,559,754 (-39% OI, 4w +257,447, 87th pct of 3y)
**This week:** 12-23 08:30 ET United States: Core PCE Price Index · 12-23 08:30 ET United States: Core PCE Prices (cons 2.50%, prev 3.30%) · 12-23 08:30 ET United States: GDP (cons 4.3%, prev 2.2%) · 12-23 08:30 ET United States: GDP Price Index (cons 1.8%, prev 6.1%) · 12-23 08:30 ET United States: GDP Sales (cons 2.6%, prev 2.8%) · 12-23 08:30 ET United States: PCE Price index

### US 10y  `US10Y`  4.86% (2026-12-16)
**Move:** 1w -8bp · 4w -21bp (78th pct of 2y 4w moves) · 13w -15bp · 52w range position 66% (lo 3.962 / hi 5.311)
**Drivers (recent corr):** CL=F +0.24 [weak] · ^NDX +0.55 [INVERTED] · T10YIE (missing) · DE10Y +0.65 [textbook] → **in charge: DE10Y** (Global duration)
**Last 20 sessions decomposed (R² 0.27, n=60):** actual -21bp = DE10Y -8bp · ^NDX -6bp · CL=F -3bp · unexplained -3bp
**Positioning (CFTC UST 10Y NOTE, 2026-12-08, + = long US 10y):** lev funds +2,617,385 (+41% OI, 4w +316,058, 100th pct of 3y) · asset mgrs -3,224,985 (-51% OI, 4w -71,224, 3rd pct of 3y)
**This week:** 12-23 08:30 ET United States: Core PCE Price Index · 12-23 08:30 ET United States: Core PCE Prices (cons 2.50%, prev 3.30%) · 12-23 08:30 ET United States: GDP (cons 4.3%, prev 2.2%) · 12-23 08:30 ET United States: GDP Price Index (cons 1.8%, prev 6.1%) · 12-23 08:30 ET United States: GDP Sales (cons 2.6%, prev 2.8%) · 12-23 08:30 ET United States: PCE Price index

### US 30y  `US30Y`  5.24% (2026-12-16)
**Move:** 1w -7bp · 4w -17bp (71st pct of 2y 4w moves) · 13w -11bp · 52w range position 59% (lo 4.633 / hi 5.665)
**Drivers (recent corr):** US2Y +0.95 [textbook] · T10YIE (missing) → **in charge: US2Y** (Front end)
**Last 20 sessions decomposed (R² 0.78, n=60):** actual -17bp = US2Y -13bp · unexplained -4bp
**Positioning (CFTC UST BOND, 2026-12-08, + = long US 30y):** lev funds +127,194 (+7% OI, 4w -22,664, 2nd pct of 3y) · asset mgrs -345,654 (-18% OI, 4w +49,336, 99th pct of 3y)
**This week:** 12-23 08:30 ET United States: Core PCE Price Index · 12-23 08:30 ET United States: Core PCE Prices (cons 2.50%, prev 3.30%) · 12-23 08:30 ET United States: GDP (cons 4.3%, prev 2.2%) · 12-23 08:30 ET United States: GDP Price Index (cons 1.8%, prev 6.1%) · 12-23 08:30 ET United States: GDP Sales (cons 2.6%, prev 2.8%) · 12-23 08:30 ET United States: PCE Price index

### Bund 10y  `DE10Y`  3.14% (2026-12-16)
**Move:** 1w -8bp · 4w -27bp (90th pct of 2y 4w moves) · 13w -44bp · 52w range position 46% (lo 2.69 / hi 3.66)
**Drivers (recent corr):** US10Y +0.65 [textbook] · BZ=F +0.16 [weak] · FR_DE (missing) → **in charge: US10Y** (US spillover)
**Last 20 sessions decomposed (R² 0.06, n=60):** actual -27bp = US10Y -4bp · BZ=F +1bp · unexplained -24bp
**This week:** 12-17 05:00 ET Euro Zone: Core CPI (cons 2.4%, prev 2.6%) · 12-17 05:00 ET Euro Zone: CPI (cons 3.7%, prev 4.0%) · 12-17 08:15 ET Euro Zone: Deposit Facility Rate (cons 2.75%, prev 2.50%) · 12-17 08:15 ET Euro Zone: ECB Monetary Policy Statement · 12-17 08:15 ET Euro Zone: ECB Interest Rate Decision (cons 2.90%, prev 2.65%) · 12-17 08:45 ET Euro Zone: ECB Press Conference

### Gilt 10y  `GB10Y`  5.01% (2026-12-16)
**Move:** 1w -11bp · 4w -28bp (89th pct of 2y 4w moves) · 13w -28bp · 52w range position 58% (lo 4.352 / hi 5.478)
**Drivers (recent corr):** US10Y +0.75 [textbook] · GBPUSD=X -0.15 [weak] → **in charge: US10Y** (US spillover)
**Last 20 sessions decomposed (R² 0.41, n=60):** actual -28bp = US10Y -10bp · GBPUSD=X +3bp · unexplained -21bp
**This week:** 12-17 07:00 ET United Kingdom: BoE Interest Rate Decision (cons 4.25%, prev 4.00%) · 12-17 07:00 ET United Kingdom: BoE MPC Meeting Minutes · 12-18 02:00 ET United Kingdom: Core Retail Sales (cons 2.6%, prev 2.5%) · 12-18 02:00 ET United Kingdom: Retail Sales (cons -0.3%, prev 0.7%) · 12-22 02:00 ET United Kingdom: GDP (cons 0.7%, prev 0.5%)

### JGB 10y  `JP10Y`  2.62% (2026-12-16)
**Move:** 1w -7bp · 4w -29bp (98th pct of 2y 4w moves) · 13w -38bp · 52w range position 57% (lo 1.972 / hi 3.111)
**Drivers (recent corr):** US10Y +0.26 [weak] · USDJPY=X +0.34 [textbook] → **in charge: USDJPY=X** (Weak yen -> BoJ pressure)
**Last 20 sessions decomposed (R² 0.42, n=60):** actual -29bp = US10Y -8bp · USDJPY=X +6bp · unexplained -28bp
**This week:** 12-17 18:30 ET Japan: National Core CPI (cons 2.6%, prev 2.2%) · 12-17 22:00 ET Japan: BoJ Monetary Policy Statement · 12-17 22:00 ET Japan: BoJ Interest Rate Decision (cons 1.50%, prev 1.25%) · 12-18 01:30 ET Japan: BoJ Press Conference · 12-22 18:50 ET Japan: Monetary Policy Meeting Minutes

### Canada 10y  `CA10Y`  3.55% (2026-12-16)
**Move:** 1w -7bp · 4w -25bp (90th pct of 2y 4w moves) · 13w -37bp · 52w range position 49% (lo 3.13 / hi 3.99)
**Drivers (recent corr):** US10Y +0.89 [textbook] · CL=F +0.14 [weak] → **in charge: US10Y** (US spillover)
**Last 20 sessions decomposed (R² 0.70, n=60):** actual -25bp = US10Y -14bp · CL=F -1bp · unexplained -10bp
**This week:** 12-18 08:30 ET Canada: Core Retail Sales (cons -1.1%, prev 1.0%) · 12-18 08:30 ET Canada: Retail Sales · 12-23 08:30 ET Canada: GDP (cons 0.2%, prev -0.3%)

### French spread (proxy)
_no data_


## 8. Commodities

### WTI crude  `CL=F`  76.33 (2026-12-16)
**Move:** 1w -6.9% · 4w -8.3% (64th pct of 2y 4w moves) · 13w -25.1% · 52w range position 36% (lo 55.94 / hi 112.9)
**Drivers (recent corr):** XLE +0.72 [textbook] · ^GSPC -0.31 [INVERTED] · HG=F -0.17 [weak] · DX-Y.NYB -0.04 [weak] → **in charge: XLE** (Energy equities (do they believe the move?))
**Last 20 sessions decomposed (R² 0.30, n=60):** actual -8.7% = XLE -4.0% · ^GSPC +2.6% · HG=F +1.3% · DX-Y.NYB +0.6% · unexplained -9.2%
**Positioning (CFTC WTI-PHYSICAL, 2026-12-08, + = long WTI crude):** managed money -5,920 (-0% OI, 4w -31,634, 6th pct of 3y) · producers +385,449 (+21% OI, 4w +16,861, 98th pct of 3y)
**This week:** 12-23 08:30 ET United States: Core PCE Price Index · 12-23 08:30 ET United States: Core PCE Prices (cons 2.50%, prev 3.30%) · 12-23 08:30 ET United States: GDP (cons 4.3%, prev 2.2%) · 12-23 08:30 ET United States: GDP Price Index (cons 1.8%, prev 6.1%) · 12-23 08:30 ET United States: GDP Sales (cons 2.6%, prev 2.8%) · 12-23 08:30 ET United States: PCE Price index

### Gold  `GC=F`  3,680 (2026-12-16)
**Move:** 1w -3.2% · 4w -1.7% (19th pct of 2y 4w moves) · 13w -16.4% · 52w range position 9% (lo 3,515 / hi 5,318)
**Drivers (recent corr):** DFII10 (missing) · DX-Y.NYB +0.23 [weak] · SI=F +0.94 [textbook] · BTC-USD +0.11 [weak] → **in charge: SI=F** (Precious block)
**Last 20 sessions decomposed (R² 0.83, n=60):** actual -1.7% = SI=F -3.3% · DX-Y.NYB -0.8% · BTC-USD +0.5% · unexplained +1.9%
**Positioning (CFTC GOLD, 2026-12-08, + = long Gold):** managed money +98,851 (+28% OI, 4w -13,490, 18th pct of 3y) · producers +521 (+0% OI, 4w +11,402, 100th pct of 3y)
**This week:** 12-23 08:30 ET United States: Core PCE Price Index · 12-23 08:30 ET United States: Core PCE Prices (cons 2.50%, prev 3.30%) · 12-23 08:30 ET United States: GDP (cons 4.3%, prev 2.2%) · 12-23 08:30 ET United States: GDP Price Index (cons 1.8%, prev 6.1%) · 12-23 08:30 ET United States: GDP Sales (cons 2.6%, prev 2.8%) · 12-23 08:30 ET United States: PCE Price index

### Silver  `SI=F`  42.1 (2026-12-16)
**Move:** 1w -7.4% · 4w -6.4% (41st pct of 2y 4w moves) · 13w -35.7% · 52w range position 3% (lo 40.05 / hi 115.1)
**Drivers (recent corr):** GC=F +0.94 [textbook] · HG=F +0.87 [textbook] → **in charge: GC=F** (Gold)
**Last 20 sessions decomposed (R² 0.87, n=60):** actual -6.6% = HG=F -3.1% · GC=F -2.3% · unexplained -1.2%
**Positioning (CFTC SILVER, 2026-12-08, + = long Silver):** managed money -3,400 (-3% OI, 4w -7,015, 3rd pct of 3y) · producers -10,722 (-9% OI, 4w +1,339, 99th pct of 3y)
**This week:** 12-23 08:30 ET United States: Core PCE Price Index · 12-23 08:30 ET United States: Core PCE Prices (cons 2.50%, prev 3.30%) · 12-23 08:30 ET United States: GDP (cons 4.3%, prev 2.2%) · 12-23 08:30 ET United States: GDP Price Index (cons 1.8%, prev 6.1%) · 12-23 08:30 ET United States: GDP Sales (cons 2.6%, prev 2.8%) · 12-23 08:30 ET United States: PCE Price index

### Copper  `HG=F`  5.305 (2026-12-16)
**Move:** 1w -4.9% · 4w -6.3% (60th pct of 2y 4w moves) · 13w -19.5% · 52w range position 4% (lo 5.235 / hi 6.804)
**Drivers (recent corr):** ^GSPC +0.65 [textbook] → **in charge: ^GSPC** (Global growth)
**Last 20 sessions decomposed (R² 0.24, n=60):** actual -6.5% = ^GSPC -2.9% · unexplained -3.6%
**Positioning (CFTC COPPER- #1, 2026-12-08, + = long Copper):** managed money +23,426 (+8% OI, 4w -11,638, 36th pct of 3y) · producers -21,653 (-8% OI, 4w +26,556, 97th pct of 3y)
**This week:** 12-23 08:30 ET United States: Core PCE Price Index · 12-23 08:30 ET United States: Core PCE Prices (cons 2.50%, prev 3.30%) · 12-23 08:30 ET United States: GDP (cons 4.3%, prev 2.2%) · 12-23 08:30 ET United States: GDP Price Index (cons 1.8%, prev 6.1%) · 12-23 08:30 ET United States: GDP Sales (cons 2.6%, prev 2.8%) · 12-23 08:30 ET United States: PCE Price index

### Nat gas (US)  `NG=F`  3.943 (2026-12-16)
**Move:** 1w +8.1% · 4w +16.9% (77th pct of 2y 4w moves) · 13w +35.9% · 52w range position 29% (lo 2.523 / hi 7.46)
**Drivers (recent corr):** CL=F +0.41 [textbook] → **in charge: CL=F** (Energy complex)
**Last 20 sessions decomposed (R² 0.00, n=60):** actual +15.6% = CL=F -0.7% · unexplained +16.3%
**Positioning (CFTC NAT GAS NYME, 2026-12-08, + = long Nat gas (US)):** managed money -257,478 (-16% OI, 4w -33,015, 1st pct of 3y) · producers +30,241 (+2% OI, 4w +15,493, 98th pct of 3y)
**This week:** 12-23 08:30 ET United States: Core PCE Price Index · 12-23 08:30 ET United States: Core PCE Prices (cons 2.50%, prev 3.30%) · 12-23 08:30 ET United States: GDP (cons 4.3%, prev 2.2%) · 12-23 08:30 ET United States: GDP Price Index (cons 1.8%, prev 6.1%) · 12-23 08:30 ET United States: GDP Sales (cons 2.6%, prev 2.8%) · 12-23 08:30 ET United States: PCE Price index


## 9. Crypto

### Bitcoin  `BTC-USD`  43,797 (2026-12-16)
**Move:** 1w -13.1% · 4w -30.5% (98th pct of 2y 4w moves) · 13w -42.5% · 52w range position 0% (lo 43,797 / hi 96,929)
**Drivers (recent corr):** ^NDX +0.45 [textbook] · DX-Y.NYB -0.11 [weak] · GC=F +0.11 [weak] → **in charge: ^NDX** (Tech / speculation)
**Last 20 sessions decomposed (R² 0.28, n=60):** actual -36.3% = DX-Y.NYB -5.0% · ^NDX -3.9% · GC=F +0.3% · unexplained -27.7%
**Positioning (CFTC BITCOIN, 2026-12-08, + = long Bitcoin):** lev funds -2,688 (-14% OI, 4w -1,445, 97th pct of 3y) · asset mgrs +1,937 (+10% OI, 4w -19, 2nd pct of 3y)
**This week:** 12-23 08:30 ET United States: Core PCE Price Index · 12-23 08:30 ET United States: Core PCE Prices (cons 2.50%, prev 3.30%) · 12-23 08:30 ET United States: GDP (cons 4.3%, prev 2.2%) · 12-23 08:30 ET United States: GDP Price Index (cons 1.8%, prev 6.1%) · 12-23 08:30 ET United States: GDP Sales (cons 2.6%, prev 2.8%) · 12-23 08:30 ET United States: PCE Price index


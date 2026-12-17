<!-- Edition 2026-12-16 (refresh). Previous edition: PAGE_TEXT_2026-10-20.md -->
<!-- Per-licensee watermarks (zero-width runs) and the page Ref fingerprint stripped — see ../README.md -->
Quantitative And Macro Insights
Open Interest
Lesson 2
Lesson 2 Of 6
Part 3, Open Interest

# Reading The CME: Data Access

The count from Lesson 1 is published by the exchange, strike by strike. This lesson goes to the page, finds a product and reads the grid part by part: what each number is, what the shade does and does not say, what the codes mean, and how old the count is when you see it.

17 Minute Read · 8 Chapters · 5 Figures

## By The End You Can
- Say what the CME is, and how much of a market its count covers.
- Find a product on the exchange's open interest heatmap, and say what has changed about getting in.
- Name the six parts of the grid and read a cell.
- Say what the shade compares, and why numbers and not shades are compared across expiries.
- Decode a futures code and a weekly option code.
- Say which trading day's count you are looking at, by the UK clock.

## In This Lesson
1. Why The CME Matters
2. Accessing The Options Heatmap
3. Anatomy Of The Options Heatmap
4. Understanding Contract Codes
5. Understanding Strike Format
6. Useful Heatmap Features
7. Most-Watched Products
8. From Data To Actionable Levels

Before this lesson: Lesson 1, Foundations Of Open Interest.

01
## Why The CME Matters

The Chicago Mercantile Exchange publishes its own count of open interest for every strike and expiry it lists. Here's how to access it and what you're looking at.

The CME Group calls itself the world's leading derivatives marketplace. It operates the Chicago Mercantile Exchange, Chicago Board of Trade (CBOT), New York Mercantile Exchange (NYMEX), and COMEX. If you trade FX, indices, commodities, or interest rates, the benchmark futures and options on them are listed here, and the positions in them are counted and published.

Unlike retail platforms that only show you price, the CME publishes detailed open interest data across every strike and expiration. This is the exchange's own count: the same one that bank trading desks and funds can see.

Key Insight
The CME Options Open Interest Heatmap updates daily, and the exchange describes its tools of this kind as free. When this lesson was checked, on 3 December 2026, the page asked visitors to log in or create an account before it showed the grid. The account is free to create.

FX Futures
EUR/USD, GBP/USD, USD/JPY and all major pairs. The FX market mostly trades off-exchange, between banks, where nothing is published. This is the part of it that is counted in public.

Equity Indices
S&P 500 (ES), Nasdaq (NQ), Dow (YM). Every major index with massive options flow you can track.

Commodities
Crude oil, gold, silver, natural gas. NYMEX and COMEX data revealing real positioning in physical markets.

Interest Rates
Treasury futures and SOFR. Where the biggest money in the world positions on rates.

Read the four cards for what they are. By the number of contracts traded the CME is not the world's largest exchange: India's NSE held that place for years, and said in July 2025 that Brazil's B3 had passed it. What the CME has is the benchmark contracts for the markets this series uses, and a public count of every position in them.

Currencies show the scale. Currency trading off-exchange averaged $9.6 trillion a day in April 2025. The CME's euro future traded 228,964 contracts a day in November 2026, and one contract is 125,000 euros, which comes to about 28.6 billion euros a day. So the count you are about to read is a small part of the currency market. It is worth reading because it is the part that is counted and published, strike by strike. Carry that through every later lesson: a level on this grid is where listed options are held, not where the whole market stands.

02
## Accessing The Options Heatmap
Where the grid is, what it asks of you at the door, and the way to one product.

The CME Options Open Interest Heatmap is buried a few clicks deep on their website. Here's the direct path.

cmegroup.com/tools-information/quikstrike/open-interest-heatmap.html

That is the address as it stood on 3 December 2026. An earlier one, which ended options-open-interest-heatmap.html, may still be in your bookmarks.

Checked on 3 December 2026: signed out, the page opens and the grid is blurred behind a box that asks you to log in or create an account. The account is free to create, and so is the tool. Until at least August 2025 the grid opened without a login.

The three steps below describe the tool as it stood on 4 August 2025. The exchange changes its menus, and its own guide describes the choice in two steps where the menu of that date had three. Follow the order and not the exact labels: the asset class first, the product last.

1. Navigate to the Product Selector
When you first load the heatmap, you'll see a product selector in the top-left corner. Click SELECT PRODUCT to open the navigation panel.
This reveals a three-column layout: Asset Class, then Product Family, then Product. Think of it as a drill-down menu from broad category to specific contract.

This lesson first carried a picture of the exchange's product menu here. The picture is the exchange's and is not reproduced. Figure 1 sets out the names it showed.

The Navigation Panel: click "Select Product" to open it, choose your Asset Class (FX, Equities and so on), select the Product Family, then pick the specific contract. Here we're navigating to EUR/USD (6E) by way of Foreign Exchange, then FX Majors.

Figure 1 — Illustration
### The Product Menu, As It Stood
Three choices, from the broad class down to the one contract.

1 Asset Class
- Agriculture
- Cryptocurrency
- Energy
- Equity Indexes
- Foreign Exchange (chosen)
- Interest Rates
- Metals

2 Product Family
- FX Majors (chosen)
- FX Emerging Markets

3 Product
- EUR/USD (EUU|6E) (chosen)
- AUD/USD (ADU|6A)
- CAD/USD (CAU|6C)
- CHF/USD (CHU|6S)
- GBP/USD (GBU|6B)
- JPY/USD (JPU|6J)

The menu's names as they stood on 4 August 2025, set out as three lists. It is a list of names, not a picture of the exchange's screen. The marked path is the one this lesson follows. In each product's brackets the first code is the option's and the second is the future's. The exchange changes its menus, and its own guide describes two steps, a product group and then a product. The order holds either way: the broad class first, the one contract last.

2. Select Your Asset Class
The left column shows all available asset classes. For most traders, you'll focus on:

| Asset Class | What's Included | Key Products |
| Foreign Exchange | All currency futures and options | 6E (EUR/USD), 6B (GBP/USD), 6J (USD/JPY) |
| Equity Indexes | US and international index products | ES (S&P 500), NQ (Nasdaq), YM (Dow) |
| Energy | Oil, gas, and related products | CL (Crude Oil), NG (Natural Gas) |
| Metals | Precious and industrial metals | GC (Gold), SI (Silver), HG (Copper) |
| Interest Rates | Treasury and short-term rate products | ZN (10Y Note), ZB (30Y Bond) |

3. Drill Down to Your Product
Once you select an Asset Class, the middle column populates with Product Families. Select one, and the right column shows individual products.
For example: Foreign Exchange, then FX Majors, then EUR/USD (EUU|6E)
The code in parentheses (like 6E) is the futures symbol: you'll see this referenced everywhere in professional trading.

There are two codes in those brackets. 6E is the future. EUU is the monthly option on that future. It is option codes that head the columns of the grid, and Chapter 4 reads them.

An Account Is Now Asked For
You didn't need to create a CME account to access this data until at least August 2025. It was completely free and public. Some advanced features required login, but the heatmap itself was fully accessible. On 3 December 2026 that had changed: signed out, the grid was blurred behind a box asking you to log in or create an account. The account is free, and so is the tool.

03
## Anatomy Of The Options Heatmap
Six parts to find, and one thing the shade does not say.

Once you've selected a product, you'll see the main heatmap grid. This is where the magic happens. Let's break down exactly what you're looking at.

This lesson first carried a picture of the exchange's grid here. The picture is the exchange's and is not reproduced. Figure 2 is a grid laid out the same way.

The Full Heatmap: Strikes run vertically down the left. Expirations run horizontally across the top. Each cell shows open interest for that strike/expiration combination. Highlighting indicates concentration: within a column, the stronger the shade, the more contracts.

Figure 2 — Interactive
### The Grid, Part By Part
Six things to find before reading a single number.

Parts: Strike · Expiry · C / P · The Number · The Shade · DTE

Open interest, in contracts: each column on its own scale
Future 6EU5 at 1.1600
| Strike | WE1Q5 1 DTE C | WE1Q5 1 DTE P | EUUQ5 3 DTE C | EUUQ5 3 DTE P | EU3Q5 10 DTE C | EU3Q5 10 DTE P |
| 1.1450 | 24 | 100 | 118 | 1,344 | 4 | 23 |
| 1.1500 | 16 | 185 | 86 | 2,768 | 5 | 44 |
| 1.1550 | 63 | 363 | 299 | 799 | 10 | 35 |
| 1.1600 | 88 | 115 | 263 | 299 | 12 | 18 |
| 1.1650 | 107 | 35 | 678 | 395 | 102 | 16 |
| 1.1700 | 80 | 21 | 3,693 | 88 | 15 | 4 |
| 1.1750 | 92 | 14 | 622 | 142 | 49 | 5 |

Strike
The leftmost column. This is the price level at which the option can be exercised. Listed in the contract's native format.

Press a part and it is marked on the grid, with what it is. The grid is laid out as the exchange's is: the future and its price on top, each option's code and its days to expiry under that, a calls and a puts column for each expiry, strikes down the side, and the strike nearest the future's price in bold. The codes are of August 2025 and long expired.

Reading the Grid
The heatmap is read like a matrix. Find your strike on the left, then scan right across expirations. A large number at a specific strike = many contracts open at that level. Who holds them, and what that does to price, is the question we take up in Lesson 4.

One thing about the shade is easy to get wrong, and an earlier version of this lesson did. The shade does not compare every cell with every other. Unless you change it, each column is shaded on its own scale, so the heaviest strike of a quiet expiry looks exactly like the heaviest strike of a busy one. On the exchange's own grid of 4 August 2025 a cell of 10 contracts carried the same full shade as a cell of 8,977 in another column.

Figure 3 — Interactive
### The Same Numbers, Shaded Two Ways
A shade is only as good as what it is compared with.

Modes: By Column · Whole Grid
(the same table as Figure 2)

By Column: 102 contracts, full shade
The largest cell of the furthest expiry (EU3Q5, calls at 1.1650) is as strong as any cell on the grid, because it is only compared with its own column.

Switch the shading. The counts are the same in both: only the scale behind the shade changes. By column is how the exchange's grid is shaded unless you change it.

In Figure 3 the largest cell of the furthest expiry holds 102 contracts. Shaded by column it is at full strength. Shaded across the whole grid it all but disappears, because the grid's largest cell holds 3,693, about 36 times as many. The exchange's tool has a drop-down for this choice, which it calls column or matrix. Use the shade to find the heaviest strikes of one expiry. To compare one expiry with another, read the numbers.

04
## Understanding Contract Codes
A product, a month letter and one digit of the year.

CME uses standardised contract codes that might look cryptic at first. Once you understand the system, they become second nature.

Example: decoding "6EU5".
6E — Product Code (EUR/USD futures)
U — Month Code (September)
5 — Year (2025)
So "6EU5" = EUR/USD September 2025 contract

CME Month Codes
| Code | Month | Code | Month | Code | Month |
| F | January | G | February | H | March |
| J | April | K | May | M | June |
| N | July | Q | August | U | September |
| V | October | X | November | Z | December |

Figure 4 — Interactive
### Build A Contract Code
A product, a month letter and the last digit of the year.

Product: 6E EUR/USD · 6B GBP/USD · 6J JPY/USD · ES S&P 500 · NQ Nasdaq 100 · GC Gold · CL Crude Oil
Month: F January · G February · H March · J April · K May · M June · N July · Q August · U September · V October · X November · Z December
Year: 2025 · 2026 · 2027 · 2028

The Code: 6EU5 — EUR/USD futures, September 2025
Its Three Parts: 6E is the product, U is September, and 5 is the last digit of 2025

Choose a product, a month and a year, and read the code. It shows how a code is put together. Not every product lists a contract for every month, and the year is a single digit, so the same code comes round again ten years on.

The year is one digit, so a code is only fixed within its decade. 6EU5 was September 2025, and the same four characters will stand for September 2035. On the grid the date beside the code settles it.

The DTE (Days To Expiration) shown in column headers tells you how soon that expiry is. Near-term expirations (low DTE) are held to matter most to price, because gamma grows as expiration approaches. That is a hypothesis, and Lesson 5 takes it up.

Weekly And Monthly Expirations
CME offers both weekly and monthly options on most products. Weeklies have codes like "WE1Q5" (the first Wednesday of August 2025). Monthly options typically have more liquidity and larger open interest. Start by focusing on monthlies until you're comfortable with the data.

The columns of the grid are options, and an option's code is built the same way with a different first part. For EUR/USD the exchange's codes are these.

| Expiry | Code |
| Monthly | EUU |
| Monday weekly | MO1 to MO5 |
| Tuesday weekly | TU1 to TU5 |
| Wednesday weekly | WE1 to WE5 |
| Thursday weekly | SU1 to SU5 |
| Friday weekly | 1EU to 5EU |

On the exchange's grid of 4 August 2025 the number counted that weekday within the month. WE1Q5 was the option that expired on the first Wednesday of August 2025, which was 6 August. EUUQ5 was that month's monthly option, which expired on Friday 8 August. Seen on Tuesday 5 August they stood at 1 and 3 days to expiry, which is how Figure 2 shows them. That grid wrote the Friday weeklies with the number after the letters, as EU3Q5: the third Friday, 15 August.

05
## Understanding Strike Format
Every strike on the grid is a price of the future, not of spot.

The strike prices shown in the CME heatmap are in futures contract format, not spot price format. This is critical to understand, and it's why Lesson 3 exists.

EUR/USD example.
CME Strike: 1.1500. This is the futures price level
Spot Equivalent: Will differ based on the basis. Covered in Lesson 3: Futures to CFD Conversion

These are options on futures. Exercise one and you hold the future at the strike. That is why every strike on the grid is a futures price.

FX Strikes
Displayed as the full exchange rate. EUR/USD 1.1500 means the option strikes at that level. Increments vary by product.

Index Strikes
Shown as index points. S&P 500 (ES) strikes step in levels such as 5500, 5550, 5600. These are futures levels, not spot index.

Commodity Strikes
In the commodity's unit. Crude oil shows dollar-per-barrel levels. Gold shows dollar-per-ounce.

Why This Matters
If you trade spot FX or CFDs, you can't just take CME strikes and draw them directly on your chart. There's a basis (a difference between futures and spot) that changes over time. Lesson 3 will teach you exactly how to convert these strikes to levels you can use.

06
## Useful Heatmap Features
What the tool can do, and how old its numbers are.

The CME heatmap has several features that make analysis easier. Here are the ones worth knowing.

Expiration Filter
The dropdown at the top lets you filter to specific expirations. Useful when you want to focus on just the front-month or a specific date.

Call/Put Combined
Toggle to view calls and puts separately or combined. Combined view helps identify total OI at each strike regardless of direction.

Settlement Data
The "Settlements" link provides yesterday's official settlement prices: useful for understanding where the market closed.

Volume And OI Toggle
Switch between viewing volume (today's activity) and open interest (cumulative positions). OI is usually more informative for levels.

The exchange's page for the tool, read on 3 December 2026, lists three more.
- Compare. In the views of change, it shows how open interest moved over one day, one week and one month.
- Column or matrix. A drop-down that switches the shading between each column on its own scale and one scale for the whole grid. Figure 3 is this switch.
- Plus and minus. Two buttons that widen or narrow the range of strikes shown.

Data Updates
CME open interest data updates once daily. The exchange publishes a trading day's preliminary counts at about midnight in Chicago and its final counts at 10:00 the next morning there, which is about 06:00 and 16:00 UK time. It reflects positions at the previous day's close. This isn't real-time data, but for identifying key levels and structural positioning, daily updates are sufficient.

Figure 5 — Interactive
### Which Count Am I Looking At?
The day after a trading day, hour by hour, in UK time.

Modes: Most Of The Year · The Weeks Out Of Step
Bands: Earlier Day · Preliminary · Final
Hours: 00:00 · 06:00 · 12:00 · 18:00 · 24:00

Most Of The Year: Preliminary from about 06:00, final from 16:00
UK time, on the business day after the trading day. In Chicago that is about midnight and 10:00 in the morning. Chicago is 6 hours behind the United Kingdom in summer and in winter alike.

Switch between the usual hours and the few weeks a year when the clocks are out of step. The line is one day on the UK clock: the business day after a trading day. It shows which count of that trading day has been published by each hour. The hours are those the exchange gives for its Daily Bulletin, which carries the same counts. The exchange does not say at what hour the heatmap itself is refreshed.

Read the date before the numbers. Before about 06:00 UK time the newest count on offer is not yesterday's but the day before's, and a position opened this morning is in no count at all until tomorrow. In the weeks when the clocks are out of step both hours come one hour earlier, at 05:00 and 15:00. The exchange has said that these reports will change from 1 January 2027, so check the hours against its own page.

07
## Most-Watched Products
Seven markets, their symbols and where they sat in the menu.

Here are the products most relevant to retail traders, with their CME codes and navigation paths.

| Market And Symbol | Navigation Path | Notes |
| EUR/USD (6E) | Foreign Exchange, then FX Majors, then EUR/USD | Most liquid FX contract |
| GBP/USD (6B) | Foreign Exchange, then FX Majors, then GBP/USD | Fourth by volume among the CME's currency futures in November 2026 |
| USD/JPY (6J) | Foreign Exchange, then FX Majors, then JPY/USD | Note: CME quotes as JPY/USD. Second most traded FX |
| S&P 500 (ES) | Equity Index, then US Index, then E-mini S&P 500 | The benchmark index |
| Nasdaq 100 (NQ) | Equity Index, then US Index, then E-mini Nasdaq | Tech-heavy index |
| Gold (GC) | Metals, then Precious, then Gold | Per troy ounce |
| Crude Oil (CL) | Energy, then Crude Oil, then WTI Crude | Per barrel |

The paths are as they stood in August 2025. In November 2026 the CME's busiest currency futures were, in order, the euro, the yen, the Australian dollar and the pound.

JPY Note
CME quotes Japanese Yen futures as JPY/USD (dollars for one yen), which is the inverse of how most retail platforms quote USD/JPY. The conversion is simple (1 / rate) but it's a common source of confusion. We'll handle this in Lesson 3.

A CME price such as 0.0065 — dollars for one yen
1 / 0.0065 = 153.85 yen for one dollar
One contract = 12,500,000 yen
Its smallest move = 0.0000005 dollars a yen: 12,500,000 × 0.0000005 = $6.25

08
## From Data To Actionable Levels
The grid is in futures prices. Your chart is not.

You now know how to access the CME options heatmap and understand what you're looking at. But there's a critical gap: the strikes shown are in futures format, and you likely trade spot or CFDs.

In the next lesson, we'll teach you how to convert futures strikes to spot/CFD levels, so you can actually plot these institutional positioning levels on your trading charts.

| Lesson | Topic |
| 01 | Foundations of Open Interest |
| 02 | Reading the CME & Data Access |
| 03 | Futures to CFD Conversion |
| 04 | The Open Interest Matrix |
| 05 | Gamma & Dealer Dynamics |
| 06 | Trading Frameworks |

The previous lesson is Foundations. The next lesson is Futures to CFD Conversion.

Checkpoint
### Check What You Can Now Do
Six questions. Answer each one before you open it.

1. The CME's euro future traded 228,964 contracts a day in November 2026. Why is its count a small part of the currency market, and why read it anyway?
2. You open the heatmap's page and the grid is blurred. What has happened?
3. Two cells carry the same full shade, one in the monthly column and one in a weekly column. Do they hold the same number of contracts?
4. Decode 6EU5 and WE1Q5.
5. The grid shows a heavy strike at 1.1500 in EUR/USD. Can you draw a line at 1.1500 on a spot chart?
6. It is 09:00 in the United Kingdom on a Wednesday. Which trading day's count is the newest, and is it final?

## Key Takeaways

Where It Is
The CME Options Heatmap holds the exchange's own count of open interest, strike by strike. It is free, and since at least December 2026 it asks for a free login first

The Way In
Navigate by Asset Class, then Product Family, then Product to find your market

The Grid
The grid shows strikes vertically, expirations horizontally, with C/P columns for calls and puts

The Shade
The shade shows OI concentration within one column: stronger = more contracts than the other strikes of that expiry. Across expiries, compare the numbers

The Code
Contract codes follow the format: Product + Month + Year (for example, 6EU5 = EUR/USD September 2025)

Futures Prices
Strike prices are in futures format: conversion to spot/CFD levels is covered in Lesson 3

A Day Old
Data updates daily, reflecting previous day's close: sufficient for structural analysis

Disclaimer
Educational content only. Not financial advice. The figures and worked examples in this lesson use simulated data, made for the purpose of example. Figure 1 lists the names in the exchange's product menu as they stood on 4 August 2025. Figure 5 uses the hours the exchange gives for its Daily Bulletin, read on 3 December 2026.

Previous: Lesson 1, Foundations Of Open Interest
Next: Lesson 3, Futures To CFD Conversion
Every strike on the grid is a futures price. The next lesson turns it into a level on the chart you trade.

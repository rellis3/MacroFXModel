# Macro: growth, inflation, fiscal, cross-asset regimes

Supporting knowledge, not evidence (see README).

### "Good news is bad news" is a regime, not a rule (2026-12-01, Jessinskip, informational)
The same data surprise moves equities opposite ways depending on what the market fears. When inflation is the worry, a
strong jobs report means a firmer Fed, higher yields and lower indices (5 June 2026: a hold instead of the hoped-for cut,
Nasdaq −4%). When growth is the worry, the same beat is bullish. Her 2026 frame has two drivers: inflation (oil, Hormuz,
yields) pushes the S&P down, AI earnings push it up, inside a 7,300–7,620 range. Reasoning: she names what would release
the range (AI earnings continue, Hormuz resolved, so inflation expectations and yields fall).
Status: PARTLY ON FILE: `rate-surprise-events` uses the sign of the rolling Nasdaq–2y correlation as this regime switch
(UNDERPOWERED for post-release returns); `stock-bond-flip` CONTEXT (inflation-regime episodes last a median 5 sessions).
Tags: mechanism, reasoning, equities, rates.
Source: [note](../intake/informational/jessinskip/2026-12-01-spx-range-inflation-vs-ai.md)

### The refinancing wall: bills reach the interest bill first (2026-11-30, Refinancing Wall page, informational)
About $31.9tn of US marketable debt (31 Oct 2026) has to roll. Of the $10.9tn due within 12 months, $7.4tn is T-bills that
already pay the bill rate. The real cheap-to-expensive roll is about $3.2tn a year of notes and bonds at a ~2.8% average coupon,
rolling into a 4.6–4.9% curve. So the Fed's policy rate reaches the interest bill faster than the 10-year does: each 1pp on the
whole stock is about $320bn a year once fully re-priced, about $80bn of it within months through bills. The average rate paid
(3.57% in Oct 2026, from 1.42% in Jan 2022) keeps rising while the 10-year sits above it.
Status: UNTESTED (Treasury arithmetic, nothing to test). Tags: mechanism, fiscal, rates.
Source: [note](../intake/informational/pasted-explainers/2026-11-30-refinancing-wall.md)

### The 2026 rise in the 10-year was real yield and term premium, not inflation (2026-11-30, Refinancing Wall page, informational)
From the 27 Feb 2026 low to late November the 10-year rose 0.88pp: real yield (TIPS) +1.01, breakeven −0.10, Kim-Wright term
premium +0.43 (peak 1.10% on 5 Oct, with the 10-year at 5.31%). The page reads this as supply and fiscal risk plus a hawkish Fed
(oil worked through CPI and the September hike), not an inflation scare.
Status: PARTLY ON FILE (`yield-ladder-*` UNDERPOWERED: the legs explain the same day, no lead shown). Tags: mechanism, rates.
Source: [note](../intake/informational/pasted-explainers/2026-11-30-refinancing-wall.md)

### Credit default swaps: who pays whom, and how to read the spread (2026-12-03, Jessinskip, informational)
A CDS passes a bond's default risk from the protection buyer to the protection seller. The buyer pays a quarterly premium
(quoted as a spread in bp; 5 years is the standard term). On default, the seller pays the loss: face value minus
recovery, which the market usually assumes is about 40%. Read it three ways: the level against peers (Nov 2026 5y:
MSFT 49, NVDA 143, ORCL 371 bp), the speed of widening (ORCL ~76 → 371 bp in a year), and the curve (when short-dated
protection costs more than long-dated, the curve is inverted and the risk is near-term). Desk addition (not JS's): spread ≈ default
probability × (1 − recovery), so 371 bp at 40% recovery is about a 6% a year risk-neutral default intensity.
Status: PARTLY ON FILE at index level only: `credit-leads-equities` NULL (Baa spreads don't lead NAS100/SPX at 1–20
sessions); `mv-creditstack-range` CONTEXT. Single-name CDS is UNTESTED (no data feed). Tags: mechanism, credit, equities.
Source: [note](../intake/informational/jessinskip/2026-12-03-credit-default-swaps-explained.md)

### Stocks up with yields means growth; stocks down with yields means inflation (2026-12-13, Marilee Cordova, informational)
The sign of the rolling equity/2y-yield correlation is the read. Positive (stocks rise as yields rise) means yields are
moving on growth or policy optimism. Negative means yields are moving on inflation, as in 2022. On 2026-12-10 the 20-day
corr was SPX +0.52 and Nasdaq +0.54, against about +0.13 over 126 days. That reading is reached on 8 to 13% of days since 2015.
The same clip: US indices track HY OAS closely on the same day (20-day corr -0.84 to -0.86). HY OAS widened from
2.60% to 3.76% over the last six months.
Status: PARTLY ON FILE: `stock-bond-flip` CONTEXT (negative episodes last a median of 5 sessions);
`credit-leads-equities` NULL (widening does not lead equities at 1-20 sessions). Tags: mechanism, regime, credit.
Source: [note](../intake/informational/marilee-cordova/2026-12-13-rates-up-stocks-up-growth-not-inflation.md)

### Four markets, four questions: mood, demands, uncertainty, expectations (2027-01-01, Jessinskip, informational)
Stocks show investor mood, Treasury yields show what investors demand to be paid, options show how much movement is being
paid for, and prediction markets show the odds on named events. Stocks tell you money is moving, not why, so look for the
reason in another market. If yields are rising, ask whether it is growth or inflation before naming a cause.
Desk corrections: the cleanest split is breakeven (inflation) against real yield, with event odds as a cross-check. She
says the Fed raises the front end when growth slows; it is the other way round. Hikes come from inflation or overheating, and
the curve then flattens because slower growth is expected *later*. A steeper curve is not automatically a growth signal.
Status: PARTLY ON FILE: `stock-bond-flip` CONTEXT; `curve-inversion` NULL (steepenings did no better); prediction markets
as an explainer of yields, and cyclical/defensive ratios as a lead, UNTESTED. Tags: mechanism, reasoning, cross-asset.
Source: [note](../intake/informational/jessinskip/2027-01-01-four-markets-one-puzzle.md)

### 2026 as one chain, and who holds the debt (2027-01-01, Jessinskip, informational)
Iran war → oil to about $113 → CPI 2.4% to 4.2% → a Fed that hiked twice (to 4–4.25%) → 2-year up more than the 10-year (2s10s
71 → 23 bp, a bear flattener) → dearer borrowing as big tech funds AI data centres with debt. Underneath, central banks (who hold
whatever the price) own less: their Treasuries held at the New York Fed fell about $220bn from late February to 30 December. Buyers who
care about price can also sell, which she says makes bonds jumpier. Reasoning: she fixes levels in advance and judges by the close.
Desk correction: the 10-year's 0.88 pp rise over the year was all real yield (1.93 → 2.90%); the 10-year breakeven didn't rise
(2.25 → about 2.2%). Inflation worked through the Fed's response, not long-run inflation expectations.
Status: PARTLY ON FILE: `yield-ladder-*` UNDERPOWERED; `nbfi-rates-vol` UNDERPOWERED (a different holder group); custody holdings
against bond volatility UNTESTED. Tags: mechanism, reasoning, rates, fiscal.
Source: [note](../intake/informational/jessinskip/2027-01-01-2026-year-in-review.md)

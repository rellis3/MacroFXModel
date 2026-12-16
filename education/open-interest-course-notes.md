# Open Interest Course — Lesson Notes

> **Source:** Colez Trades, "Open Interest" course, Lessons 01–06.
> **Edition:** the **2026-12-16 refresh**. Verbatim pages in
> `bank-verbatim/Lesson-0*-*/PAGE_TEXT.md`; the superseded October 2026 edition is kept
> alongside each as `PAGE_TEXT_2026-10-20.md`.
> **Purpose:** study notes on the lesson material — the key facts, definitions,
> formulas, and frameworks as taught — plus a list of research ideas to investigate off
> the back of them.

**Course arc:** what OI is (L1) → where to get the data (L2) → converting futures
strikes to spot/CFD levels (L3) → the analytical framework: walls, max pain,
magnetism (L4) → the mechanism: gamma and dealer hedging (L5) → trading
frameworks and daily process (L6).

**What kind of material this is now.** The refresh rewrote the course around one
distinction: *finding a level* versus *the claim about what the level does*. Every claim
is now labelled a hypothesis, several are given with the test that would settle them, and
the author corrects errors in his own earlier edition. Read the register with that in mind —
"the usual reading" and "the framework holds" are the author flagging an untested claim,
not endorsing it.

---

## ⚠ What the December 2026 refresh changed

These notes previously stated the October edition's version of each of the following. The
refresh **contradicts** them. Anything in this repo that was derived from the old notes
should be re-checked against this list.

| # | Old edition said | Refresh says |
|---|---|---|
| 1 | **Walls work by "fuel exhaustion"**: dealers short the calls are *fully hedged* at the strike, buying evaporates, the rally stalls — "the market loses its fuel". | **Wrong, and withdrawn.** At the strike delta ≈ 0.50, so the hedge is **half done** and growing fastest; it keeps buying *through* the strike (100 pips beyond: 6,692 of 8,450, still +190 per 10 pips). Resistance requires dealers to **own** the calls and sell into the rise. OI cannot say which side they are on. |
| 2 | Derivatives ≈ **$700T notional ≈ 7× equities + bonds**. | OTC derivatives **$846T notional** (BIS, end-June 2025) ≈ **2.66×** equities + bonds (SIFMA 2026 Fact Book, end-2025). By **market value** ≈ **$22T = 7%** of equities + bonds. The old "7×" and the new "7%" are different measures. |
| 3 | CME = **world's largest derivatives exchange**. | Not by contract volume — India's NSE led for years; CME says B3 (Brazil) passed NSE in July 2025. CME has the **benchmark** contracts, and a public count. |
| 4 | Heatmap is **free, no account required**. | Since at least **3 Dec 2026** the grid is blurred behind a free-login wall. URL also changed: `…/quikstrike/open-interest-heatmap.html` (was `options-open-interest-heatmap.html`). |
| 5 | Colour intensity = OI concentration **across the grid**. | **Per column by default.** A 10-contract cell can carry the same full shade as an 8,977-contract cell in another column (the exchange's own grid, 4 Aug 2025). Drop-down: *column* or *matrix*. **Compare numbers, not shades, across expiries.** |
| 6 | Max pain: `Call pain = Call OI × max(0, Strike − Current price)`. | That formula is wrong. Correct: for each candidate **finish** price, sum `Call OI × (Finish − Strike)` over strikes **below** and `Put OI × (Strike − Finish)` over strikes **above**; lowest total = max pain. ("Pain" = what writers pay out.) **`oiCalcMaxPain` in `js/oi.js` already does it this way** — the code was right, the notes were wrong. |
| 7 | Max pain ≈ the strike where call OI ≈ put OI. | A **coincidence** in the worked example, not the test. The real crossover: the finish where calls struck below outweigh puts struck above. |
| 8 | Gamma rises **exponentially** as DTE → 0. | Rises as **1/√t** at the strike: ~**5.5×** from 30 DTE to 1 DTE (0.013 → 0.073 per 10 pips). "It grows, and it does not explode." **Away** from the strike it *falls* (150 pips out: 0.015 at 5 DTE → 0.002 at 1 DTE). Gamma **gathers**, it does not inflate everywhere. |
| 9 | Dealers are **net short gamma** in most conditions. | Not knowable from OI. The best-known estimate (SqueezeMetrics 2016/rev. 2017, US shares) **assumes** investors sell calls and buy puts ⇒ dealers **own calls, sold puts**. Others assume dealers sold both. **Nothing published for FX.** |
| 10 | Monthly expiry = **third Friday**. | That is the *share* market's convention. The Aug 2025 monthly euro option (EUUQ5) expired **Friday 8 Aug — the second Friday**. Read expiry dates off the grid. |
| 11 | Weeklies coded by week number (`WE1Q5` = "Week 1"). | The number counts **that weekday within the month**. `WE1Q5` = **first Wednesday** of Aug 2025 (6 Aug). Full EUR/USD families: monthly `EUU`, Mon `MO1–5`, Tue `TU1–5`, Wed `WE1–5`, **Thu `SU1–5`**, Fri `1EU–5EU` (that grid wrote Fridays as `EU3Q5`). |
| 12 | "No need to calculate theoretical fair value — just measure." | Measure **and check against the carry sum**. A measured basis several pips off the sum means the two prices were not from the same moment. |
| 13 | "Capture both prices at the same moment" (no further caveat). | CME's own site: *"Prices are delayed at least 10 minutes."* TradingView free = 10-min delay. Broker spot = live. A 10-min-late future beside live spot gave **+15 to +28 pips** where the truth was **+20**, worst reading **7.6 pips out**. |
| 14 | Index/commodity basis has **typical ranges** (ES 5–20 pts, NQ 10–40, GC $2–10, CL $0.20–2.00). | Ranges dropped. It is the same carry sum: index 6,000 × 2.5% × 60/360 = **25 pts**; gold $3,000 × 4% × 60/360 = **$20**. Halve the days, halve the basis. "A single *typical* figure does not hold." |
| 15 | Index CFDs "usually track the futures" → small basis. | **Two kinds.** A *futures* CFD → basis near nothing. A *cash* CFD → **the whole carry** comes off. Verify which you have. |
| 16 | JPY worked example: spot 149.00, basis **+0.25**. | Sign was the wrong way round for the stated rates. Now spot 149.72, basis **−0.47** — and the refresh explains *why* negative is right: dollar rates above yen rates ⇒ the future is above spot in JPY/USD; invert both and the order flips. |
| 17 | P/C ratio bands presented as interpretation. | Bands **have no source**, are a convention from *share* options, and are usually taken on **volume, not OI**. Every open put has a writer: a high ratio says many puts are open, **not that anyone is afraid**. |
| 18 | Frameworks 1 and 3 given side by side without comment. | Flagged as **assuming opposite things about the same wall** (F1 needs dealers to own the options; F3 needs them to have sold them). "One position cannot cap price and then fuel it." Switching F1 → F3 after a break changes the assumption *after the fact*. |
| 19 | F1 example: PW 1.1350 / CW 1.1550 / MP 1.1450; long 1.1360, stop 1.1330, T1 1.1450 (90 pips). | Re-cut to the L4 matrix converted at a 20-pip basis: PW **1.1330** / MP **1.1480** / CW **1.1580**; long **1.1340**, stop **1.1310**, T1 **1.1480** (140 pips), T2 1.1560 (220). |

Also **new** in the refresh (no old counterpart): per-lesson objectives and checkpoint
questions; break-even win rates on every framework; worked dealer-hedge arithmetic;
three/four dealer-positioning cases side by side; a gamma-flip level (1.1489) stated as
assumption-dependent; the brake-vs-accelerator chart test; and two real citations
(Ni/Pearson/Poteshman 2005; Baltussen/Da/Lammers/Martens 2021).

---

## Lesson 01 — Foundations of Open Interest

*12 min · 7 chapters · 5 figures.*

### Definition

**Open Interest (OI)** = the total number of outstanding derivative contracts
(futures or options) currently open — not closed, exercised, or expired.

Every contract has two parties. New contract created → OI +1. Existing contract
closed → OI −1.

### OI vs Volume

| Metric | Measures | Resets daily? | Tells you about |
|---|---|---|---|
| Volume | contracts traded today | yes — starts at zero | activity and liquidity |
| Open Interest | contracts still held | no — cumulative | positioning and commitment |

Figure 1 (20 days of one contract, simulated): busiest day was day 12 — 9,150 traded and
OI **fell** 940. Largest OI change was day 16: −3,120 on *smaller* volume. Of 127,290
contracts traded over the 20 days, **50% changed nothing** (transfers). The two counts
moved the same way on only **9 of 19** days.

### The four trade scenarios

1. **New buyer + new seller** → OI **+1**.
2. **Long closes + short closes** → OI **−1**.
3. **Existing long sells to a new buyer** → **unchanged** (volume up).
4. **Existing short buys from a new seller** → **unchanged** (volume up).

Rising OI = new positions opened; falling OI = positions closed. Volume alone cannot
distinguish them.

**The symmetry caveat (new):** a rise of 15,000 is 15,000 new longs **and** 15,000 new
shorts. *The count cannot say which side wanted the trade more.* That has to be read from
price, and reading it is a hypothesis.

### Market scale — notional vs market value

- OTC derivatives: **$846T notional**, end-June 2025 (BIS) ≈ **2.66×** global equities +
  bonds (SIFMA 2026 Capital Markets Fact Book, end-2025).
- Same market by **gross market value**: ≈ **$22T** = **7%** of equities + bonds.
- Caveats the lesson states itself: the two dates are six months apart, and
  **exchange-traded derivatives are not in the BIS total**. Read it as scale, not to the
  trillion.
- Notional = what contracts *refer to*. A contract on 1,000 units at $50 has notional
  $50,000, may take a few thousand of margin, and is worth **nothing to either side** on
  the day it opens. *"Both numbers are true. Know which one you are being quoted."*

Three drivers of institutional activity: **hedging**, **leverage/exposure**, **market
making** — each now with the "whether that is readable is a thing to test" rider.

### Why retail misses this

Education gap · complexity barrier · platform limitations · CFD/spot focus. The data is
public and free; the asymmetry is in who looks.

### What OI may reveal — **four hypotheses**

Support/resistance · price magnets · trend confirmation · gamma acceleration. All four are
framed as starting points to test, with the lesson that takes each up.

OI + price, four cases (Figure 4) and **the reading usually given to each**: up/up =
buyers pressing; up/down = shorts buying back, rise may tire; down/up = sellers pressing;
down/down = longs selling out, fall may tire. **The suggested test:** after each kind of
day, how often did the next day move the same way?

Figure 5 is a simulated strike × expiry grid (calls heaviest 1.1000 near expiry at 5,560;
puts at 1.0800 at 5,390, market taken at 1.0900).

---

## Lesson 02 — Reading the CME

*17 min · 8 chapters · 5 figures.*

### Why the CME — with the scale caveat

CME Group (CME + CBOT + NYMEX + COMEX) carries the **benchmark** futures and options for
FX, indices, commodities and rates, and publishes the count. It is **not** the largest
exchange by contract volume (NSE India led for years; CME said B3 passed it in July 2025).

**How much of FX this actually covers:** OTC currency trading averaged **$9.6T/day**
(April 2025). The CME euro future traded **228,964 contracts/day** in Nov 2026 ×
€125,000 ≈ **€28.6bn/day**. So the count is a *small* slice — worth reading because it is
the slice that is published strike by strike. **A level on this grid is where listed
options are held, not where the whole market stands.**

### Access

`cmegroup.com/tools-information/quikstrike/open-interest-heatmap.html` (as of 3 Dec 2026;
the old `options-open-interest-heatmap.html` may be bookmarked).

**Login now required** — signed out, the grid is blurred behind a free-account wall
(checked 3 Dec 2026; it opened freely until at least Aug 2025).

Navigation: **Asset Class → Product Family → Product** (three columns as of 4 Aug 2025;
the exchange's own guide now describes two steps). Follow the *order*, not the labels.

Product brackets carry **two** codes: `EUR/USD (EUU|6E)` — **EUU** is the monthly
*option*, **6E** the *future*. The grid's columns are headed by **option** codes.

| Asset class | Key products |
|---|---|
| Foreign Exchange | 6E (EUR/USD), 6B (GBP/USD), 6J (JPY/USD) |
| Equity Indexes | ES, NQ, YM |
| Energy | CL, NG |
| Metals | GC, SI, HG |
| Interest Rates | ZN, ZB |

### Anatomy — six parts

**Strike** (left column, native format) · **Expiry** (column headers) · **C / P**
sub-columns · **the number** (contracts) · **the shade** · **DTE**.

### ⚠ The shade compares *within a column*

Unless changed, **each column is shaded on its own scale** — the heaviest strike of a quiet
expiry looks identical to the heaviest strike of a busy one. On the exchange's grid of
4 Aug 2025, a **10**-contract cell carried the same full shade as an **8,977**-contract cell
elsewhere. Figure 3 makes the point: the furthest expiry's largest cell (102) is at full
strength by column and vanishes on a whole-grid scale, where the max is 3,693 (~36×).

The tool's drop-down calls this **column** or **matrix**.
→ **Use the shade within one expiry. Across expiries, read the numbers.**

### Contract codes

**Product + Month + Year.** `6EU5` = 6E + U (September) + 5 (2025).

| F Jan | G Feb | H Mar | J Apr | K May | M Jun |
| N Jul | Q Aug | U Sep | V Oct | X Nov | Z Dec |

The year is **one digit** — `6EU5` is also September **2035**. The date beside the code
settles it.

**Option code families, EUR/USD:** monthly `EUU` · Mon `MO1–5` · Tue `TU1–5` ·
Wed `WE1–5` · **Thu `SU1–5`** · Fri `1EU–5EU`.

The number counts **that weekday within the month**: `WE1Q5` = first **Wednesday** of Aug
2025 = 6 Aug. `EUUQ5` (monthly) expired **Fri 8 Aug — the second Friday**. Seen on Tue
5 Aug those stood at 1 and 3 DTE. That grid wrote Fridays as `EU3Q5` (third Friday,
15 Aug).

### Strike format

Every strike is a **futures** price — these are options *on futures*; exercise gives you
the future at the strike. FX = full exchange rate; indices = futures points, not cash;
commodities = $/barrel, $/oz. Conversion is Lesson 3.

### Features

Expiration filter · call/put combined · settlements link · volume-vs-OI toggle. Plus three
from the exchange's page (read 3 Dec 2026): **Compare** (1-day / 1-week / 1-month OI
change) · **column or matrix** shading · **plus/minus** to widen the strike range.

### ⚠ Data timing, in UK hours

A trading day's **preliminary** counts publish ~midnight Chicago, **final** counts 10:00
Chicago — about **06:00 and 16:00 UK**. Chicago is 6h behind the UK year-round; in the
weeks when the clocks are out of step, **05:00 and 15:00**.

**Before ~06:00 UK the newest count is not yesterday's but the day before's**, and a
position opened this morning is in **no** count until tomorrow. The hours are the Daily
Bulletin's; the exchange does not publish when the heatmap itself refreshes, and has said
these reports change from **1 Jan 2027**.

### Products

Paths as of Aug 2025. In **Nov 2026** the CME's busiest currency futures were, in order:
**euro, yen, Australian dollar, pound** (so GBP/USD is *fourth*, not "second most traded"
on this exchange).

**JPY:** CME quotes **JPY/USD** (dollars per yen) — invert (`1/rate`) for USD/JPY.
One contract = **¥12,500,000**; tick 0.0000005 $/¥ = **$6.25**.

---

## Lesson 03 — Futures to CFD Conversion

*14 min · 9 chapters · 4 figures.*

### The basis

**Basis = Futures price − Spot price**, driven by **cost of carry** — the interest-rate
differential — and shrinking to zero at expiry.

**The carry sum (new, and the key addition):**

```
Future = Spot × (1 + USD rate × days/360) ÷ (1 + EUR rate × days/360)

Spot 1.1500, USD 4%, EUR 2%, 32 days:
  1.1500 × 1.003556 ÷ 1.001778 = 1.1520          (+20 pips)

Quick form:  Spot × rate gap × days/360
  1.1500 × 2% × 32/360 = 0.0020                   ← the check on any measured basis
```

Figure 2, three things to read: **the sign** (USD rates higher ⇒ EUR/USD future *above*
spot; EUR higher ⇒ below) · **the run-off** (~**0.64 pip/day**, steadily, to nothing) ·
**the roll jump** (a fresh 91-day contract starts ~**+58 pips**; the day the front stands
at 20, the next stands at ~78).

Measure the basis, **then check it against the sum**. Far apart ⇒ the fault is in the
prices you used.

### The formula

```
Basis      = Current futures price − Current spot price
Spot level = Futures strike − Basis

6E 1.1520, broker spot 1.1500 → basis +0.0020
Strike 1.1600 → 1.1580        ← draw the line here
```

Strictly the conversion is a **scaling** (strike × spot ÷ future): 1.1600 → 1.15799, about
**0.1 pip** from the subtraction; at 1.2000 the gap is **0.8 pip**. **Use the
subtraction.**

### ⚠ A late quote is not a basis

CME's own site: *"Prices are delayed at least 10 minutes."* TradingView free = 10-min
delay (live is paid). Broker spot is **live**. Pair a 10-minute-old future with live spot
and you measure *the basis plus whatever the market just did*.

Figure 4: truth **+20 pips at every minute**; measured with a 10-min-late quote it reads
**+15 to +28**, worst single reading **7.6 pips out**. Nothing about the basis changed —
only the timing.

**Three ways to get a basis you can trust:**
1. **Two live prices.**
2. **Two equally-late prices** — their difference is the basis as of that many minutes ago,
   and the basis hardly moves.
3. **The carry sum** as the check.

**Use the right future.** Each grid column sits under a **named** future, and that is the
price you need. On 4 Aug 2025 every **August** expiry sat under the **September** future.
One contract out ≈ the roll jump ≈ **58 pips** in the example.

### JPY (inverted)

```
6J 0.006700 → USD/JPY = 1 ÷ 0.006700 = 149.25
Broker USD/JPY 149.72 → basis = 149.25 − 149.72 = −0.47
Strike 0.006650 → 1 ÷ 0.006650 = 150.38 → 150.38 − (−0.47) = 150.85
```

**Why negative is right:** with USD 4% vs JPY 0.5% and 32 days, the yen future sits
*above* spot **in JPY/USD terms**; invert both and the order flips, so the future sits
*below* your USD/JPY spot. A negative basis moves the level **up**.

Invert all strikes of interest first, then subtract the one basis from each.

### Indices, gold, oil

| Market | What sets the basis |
|---|---|
| ES | interest **less dividends**, over days left |
| NQ | same, smaller dividends |
| GC | interest, over days left (contango common) |
| CL | storage + interest + current scarcity (contango **or** backwardation) |

Same sum: index 6,000 × 2.5% × 60/360 = **25 pts**; gold $3,000 × 4% × 60/360 = **$20**.
Halve the days and both halve — *which is why no single "typical" figure holds*.

**Index CFDs come in two kinds:** a **futures** CFD → basis near nothing; a **cash** CFD →
**the whole carry** comes off. Verify per broker.

### Workflow & discipline

Heatmap → the **named** future's price → broker spot **from the same moment** → basis →
strike − basis → plot.

**Recalculate** at least once per session **and always after a contract change**. A basis
from the wrong contract, or from prices not taken together, puts levels 10+ pips off.
Convert only the 3–5 strikes that matter.

---

## Lesson 04 — The Open Interest Matrix

*16 min · 10 chapters · 4 figures.*

### The four concepts — each stated as a claim

**Call wall** (claim: resistance) · **put wall** (claim: support) · **max pain** (claim:
magnet near expiry) · **magnetism**. The lesson's own framing: *the count says how many
contracts are open at a strike, not who holds them* — so for each idea it gives both **how
to find the level** and **what you would count to test the claim**.

### The worked matrix (used by L4, L5 and L6)

| Strike | Calls | Puts | Total | Note |
|---|---|---|---|---|
| 1.1600 | **8,450** | 1,200 | 9,650 | **Call wall** |
| 1.1550 | 3,100 | 1,800 | 4,900 | |
| 1.1500 | 2,400 | 2,200 | 4,600 | **Max pain** |
| 1.1450 | 1,900 | 2,600 | 4,500 | |
| 1.1400 | 1,100 | 3,400 | 4,500 | |
| 1.1350 | 800 | **7,800** | 8,600 | **Put wall** |

Future taken at **1.1420**, spot **1.1400**, basis 20 pips.

### Walls — relative outliers

Call wall 1.1600 (8,450 = **2.7×** the next largest call). Put wall 1.1350 (7,800 =
**2.3×**).

| vs surrounding OI | Name |
|---|---|
| 1.5× | weak — minor level |
| 2× | moderate — worth watching |
| 3×+ | strong — the kind the framework leans on |

**Note the refresh makes explicitly:** by that rule these two walls are **moderate, not
strong**, and *"the multiple names how far a strike stands out. It is not the chance that
price will stop there."*

**Why a wall might resist** is conditional (full treatment in L5): dealers who **own** the
calls are long gamma and **sell** into a rise — that selling is the resistance. Dealers who
**sold** them must **buy** as price rises, pushing it on. **OI does not say which.**

### Max pain — the corrected calculation

```
For each candidate FINISH price:
  Call payout = Σ over strikes BELOW finish:  Call OI × (Finish − Strike)
  Put payout  = Σ over strikes ABOVE finish:  Put OI  × (Strike − Finish)
  Total       = Call payout + Put payout
Max pain = the finish with the LOWEST total
```

"Pain" = what the **writers** pay out; max pain is where the largest value expires
worthless.

Dollar values for the matrix above, at **$12.50/pip**:

| Finish | Total paid to holders |
|---|---|
| 1.1350 | $17.75m |
| 1.1450 | $7.6m |
| **1.1500** | **$6.7m ← max pain** |
| 1.1550 | $8.7m |
| 1.1600 | $13.75m |
| (1.1420, price now) | $9.8m — $1.0m to calls, $8.8m to puts |

**The valley has a flat floor** — one strike either side is $7.6m / $8.7m. *"Worth knowing
before anyone calls max pain a target."*

**The crossover rule:** the total stops falling at the finish where the calls struck below
outweigh the puts struck above. Below 1.1500: 3,800 calls vs 5,200 puts (still falling).
Above: 6,200 vs 3,000 (rising). → **"call OI ≈ put OI at the strike" was a coincidence in
this example, not the test.**

**Evidence:** the best-known study is **Ni, Pearson & Poteshman (2005)** — US *shares*
clustering at strikes **on expiry days**. For **currency futures it is a hypothesis**, and
*"even firms that sell this kind of analysis describe max pain theory as controversial and
unproven."* Said to matter most within 2–3 days of expiry; it shifts as OI shifts.

### The map, and the claim

Range **1.1350–1.1600**, centre 1.1500, price 1.1400. Converted at a 20-pip basis:
**PW 1.1330 · MP 1.1480 · CW 1.1580**.

Figure 4 draws **one example path** showing all three claims at once (rise stalls under
the call wall at 1.1592, fall holds above the put wall at 1.1357, finish near max pain at
1.1499) and labels it *"a picture of the claim"*.

**The test, as given:** per expiry, record (a) did price finish between the walls,
(b) did it finish nearer max pain than it began, (c) did a touched wall hold.
*"A dozen expiries will tell you more than any one chart."*

### Systematic read + the 80/20 rule

Call wall → put wall → max pain (lowest total, **not** the balanced strike) → range →
convert. Top 1–2 call strikes + top 1–2 put strikes + rough max-pain zone = most of the
value.

### P/C ratio — with the caveats

`P/C = total put OI ÷ total call OI`. For the matrix: 19,000 / 17,750 = **1.07**.

Bands as usually given: <0.7 very bullish · 0.7–1.0 moderately bullish · 1.0–1.3 neutral ·
>1.3 bearish/heavy hedging.

**Two cautions the refresh adds:** (1) **the bands have no source** — a convention from
share options, usually computed on **volume, not OI**; (2) **every open put has a writer**
— a high ratio says many puts are open, **not who is afraid**. Contrarian readings of
extremes are a hypothesis to test, and extremes persist in strong trends.

**OI skew** = asymmetry across strikes (puts far below + calls near price = negative skew).

### Tracking OI changes

Increasing → wall strengthening · decreasing → weakening · shifting strikes →
repositioning · break + OI drop → wall may not hold on retest.

Scenario: 7,800 → 8,200 (+400, strengthening) → price touches 1.1350 and bounces
(*"the count for this day is not out until the next"*) → 6,100 (−2,100) → next test may
break.

**All four are framework readings and all four are countable:** after a wall gained
contracts, did it hold more often than after it lost them? *Runnable from the daily counts
alone.*

**Data lag:** always yesterday's close. First count out ~06:00 UK next morning (L2 Fig 5).

### Pre-session checklist (8 steps)

Heatmap (front month) → call wall → put wall → max pain (lowest total) → basis & convert →
plot CW/PW/MP → P/C ratio & skew → compare to yesterday.

---

## Lesson 05 — Gamma & Dealer Dynamics

*21 min · 10 chapters · 5 figures.* **This is the lesson the refresh changed most.**

### The core concept, restated

Dealers holding options — **bought or sold** — hedge by trading the underlying. The hedge
follows a rule, *"so its direction can be worked out, but only once you know whether they
bought the options or sold them."* The claim to be tested is that this hedging makes the
S/R seen at high-OI strikes.

### Delta and gamma

- **Delta (Δ)** — the **share of one future** the option behaves like right now. Also a
  rough (not equal) guide to the chance of expiring ITM.
  On the euro future **1 pip = $12.50/contract**, so a 0.50-delta call gains ≈ **$6.25**
  per pip — half a future.
- **Gamma (Γ)** — how fast delta changes. Largest ATM, growing toward expiry.

Figure 1 (call struck 1.1600, 5 DTE; priced on a simple rule — ~55 pips/day, no interest):
delta **0.11** at 1.1450 (150 pips below), **0.50** at the strike, **0.89** at 1.1750.
Gamma per 10 pips: **0.032** at the strike, **0.015** at either outer point (~half).

Delta says how much to hedge **now**; gamma says how much the hedge must **change**.

### Hedging flows — both sides

| Position | On the trigger | Dealer action | Market impact |
|---|---|---|---|
| **Sold** a call | price rises | **buy** | supports/extends the rally |
| **Sold** a put | price falls | **sell** | accelerates the decline |
| **Owns** a call | price rises | **sell** | leans against the rally |
| **Owns** a put | price falls | **buy** | leans against the decline |

### ⚠ The hedge is HALF DONE at the strike

Figure 2 — the 8,450 calls at 1.1600, 5 DTE, from the seller's side:

| Future | Hedge held | Per 10 pips |
|---|---|---|
| 1.1550 | 2,891 bought (**34%**) | +257 up / −248 down |
| **1.1600 (strike)** | **4,225 — exactly half** | **±274 — the largest anywhere** |
| 1.1700 (+100) | 6,692 | still **+190** per 10 pips |

*"A hedge is not complete at the strike. It is half done there, and changing at its
fastest."*

The owner's side is the exact mirror: 2,891 futures **sold**, selling 257 more into the
same rise, buying 248 back on the same fall — **every trade against the move**. Same calls,
same delta, same size; **only the side differs.**

→ **This kills the old "fuel exhaustion" story.** Resistance is **not** sellers running
out of buying; it is **owners actively selling into the rise**.

### Long vs short gamma — and the assumption underneath

| Dealer position | Price rises | Price falls | Effect |
|---|---|---|---|
| **Short gamma** (sold) | must buy | must sell | **amplifies** moves |
| **Long gamma** (owns) | must sell | must buy | **dampens** moves |

**Which they are cannot be read from OI.** Every published "dealer gamma" estimate starts
from an assumption:

- **SqueezeMetrics (2016, rev. 2017)**, US share options: assumes investors **sell calls
  and buy puts** ⇒ dealers **own calls, sold puts**. Gamma × OI, **+** for calls, **−** for
  puts, summed.
- Others assume dealers **sold** most options of both kinds.
- **For currency futures, nobody publishes which is nearer the truth.**

Figure 3, same matrix, 5 DTE, **at the current price 1.1420**, response to a 10-pip rise:

| Assumption | Hedging response | Character |
|---|---|---|
| Hedgers **own every** option | **sell 842** | brake across the whole range |
| Hedgers **sold every** option | **buy 842** | accelerator |
| Own calls, sold puts (share convention) | **buy 179** | mild accelerator |

*"One set of open interest, and the hedging is a brake, an accelerator or a mild
accelerator, depending on something the count does not show."* A **fourth** case — sold the
calls, own the puts — is not ruled out either.

**The gamma flip:** on the third estimate the sign flips at **1.1489** (below: trades with
moves ⇒ claim of acceleration; above: against ⇒ claim of stabilising). The mirror
assumption gives the mirror; **if dealers sold every option there is no flip at all.** The
level is estimable from OI *only once an assumption has been made*.

### At a call wall / put wall — both columns

Price approaching 1.1600 (from 1.1550, rising):

| Stage | Dealers **sold** the calls | Dealers **own** the calls |
|---|---|---|
| approaching | buy to hedge → **supports** the rally | sell to hedge → **leans against** it |
| at the strike | delta ≈ 0.50, **half hedged**, buying per pip at its largest | sold half the full hedge, selling per pip at its largest |
| beyond | delta → 1.0, **buying continues**, fading only well past the strike — **no resistance** | selling continues past the strike — **this is the resistance** |

Put wall at 1.1350 is the mirror: **owners buying** is the support; **sellers** keep
selling through it and the decline gathers pace.

**The counterintuitive part, rewritten:** hedging does **not** push price to a wall and
then stop. On one side it pushes toward the strike **and through it**; on the other it
leans against **every** move near the strike. A wall can be a brake **or** an accelerator
and the same OI fits both.

**And the sting:** under the share-option convention (own calls, sold puts) the **call wall
is a brake but the put wall is an accelerator** — the opposite of support. *"The tidy
picture of resistance above and support below needs hedgers to own both the calls and the
puts."*

### Gamma vs time — it gathers, it does not explode

At the strike gamma grows as **1/√t**: 30 DTE → 1 DTE is about **5.5×** (0.013 → 0.073 of
delta per 10 pips). **Away** from the strike it rises then falls: 150 pips out it is
**0.015** at 5 DTE and **0.002** at 1 DTE.

*"The hedging does not get larger everywhere. It gathers at the one or two strikes nearest
the price and leaves the others. A wall 150 pips away with one day to go has almost no
gamma left, however many contracts are open there."*

2+ weeks: flat, muted · 1 week: rising near the price · final 48h: peaks at the nearest
strike.

**Practical:** nearest liquid expiry — and **read the expiry dates off the grid**. The
third Friday is the *share* convention; the Aug 2025 monthly euro option expired Friday
**8 Aug**, the **second** Friday.

### Gamma squeeze — and the contradiction in it

Break above 1.1600 **with dealers short those calls**: delta 0.50 → 1.0, they were half
hedged, they buy to catch up, claim is acceleration.

**But:** *"the same positioning cannot make resistance and then become fuel for
acceleration."* Owners lean against moves on **both** sides of the strike; sellers push on
**both** sides. For a wall to resist and *then* feed a squeeze, **the holders have to
change, or a second group has to take over.**

### Brake vs accelerator — the chart test

Figure 5: one example path, last 5 days, starting 1.1550 (50 pips under the 8,450 calls),
**identical driving moves**, hedging strength set so that at its strongest it doubles a
move or takes a third off it:

| Case | High-to-low | Finish |
|---|---|---|
| Hedgers **own** the calls | **89 pips** | **1.1602** (beside the strike) |
| **No** hedgers | 133 pips | — |
| Hedgers **sold** the calls | **227 pips** | **1.1694** (away from it) |

**The test as given:** take the last five days of each expiry where price began within
50 pips of the largest strike; record high-to-low range and where price finished, against
your usual range. **Narrower + finish at the strike ⇒ brake. Wider + finish away ⇒
accelerator. No difference ⇒ the strike told you nothing.**

**Published evidence, on a different scale:** **Baltussen, Da, Lammers & Martens (2021)**,
60+ futures markets including currencies, 1974–2020 — the day's move up to the last half
hour tends to **carry on** in that last half hour, tied to hedging by option market makers
and leveraged funds that are **short gamma**. *"That supports the accelerator case in
general. It says nothing about any one strike."*

### The mental model — and why its last column is suspect

The six-scenario table now carries **both** dealer sides plus "the framework's reading".
The refresh's own verdict on that reading: *"It follows the first column when a wall breaks
and the second when a wall holds, and that is the trouble with it: it borrows from both
sides as needed."*

Also noted: **between the walls**, the hedging trades in Figure 3 are **as large as at the
walls** — contradicting "minimal hedging activity, range-bound".

**The feedback loop:** price → delta → hedging → more (or less) price movement. *"OI tells
you where the loop could engage; gamma tells you how large the hedging trades would be.
Neither tells you which way the loop runs."*

---

## Lesson 06 — Trading Frameworks

*18 min · 11 chapters · 4 figures.*

**The frame the refresh puts around all five:** each rests on the L5 hedging story, which
runs two ways; each is stated **with what it assumes**; **F1 and F3 assume opposite things
about the same wall**. *"None of the four is a rule that has been shown to work. Each is a
hypothesis with rules clear enough to be tested, which is the most useful thing a framework
can be."*

### Framework 5 — the daily ritual (10–15 min)

1. Heatmap, **signed in**; front month (or the weekly if within ~5 days). Newest count is
   out ~06:00 UK.
2. Call wall · put wall · max pain · secondary walls.
3. **Basis** — the **named** future vs broker spot, **same moment**; free futures quotes
   are 10 min late.
4. Convert: `spot = strike − basis`.
5. Plot and label CW / PW / MP.
6. Where is price in the structure?

Figure 1: with a 20-pip basis → **CW 1.1580 · MP 1.1480 · PW 1.1330**, price 1.1400
(180 up / 80 up / 70 down). Move the basis to 35 pips and **every line drops 15** →
1.1565 / 1.1465 / 1.1315. *The strikes did not change.* That is why step 3 is daily, and
again on a contract change.

Write down: CW · PW · MP · DTE (**off the grid**) · P/C ratio · OI changes.

### The four frameworks, with assumptions and break-evens

| | F1 Wall-to-Wall Range | F2 Max Pain Reversion | F3 Wall Break Momentum | F4 OI Confirmation |
|---|---|---|---|---|
| **Assumes** | dealers **own** the options at **both** walls | that there **is** a pull (shares-only evidence) | dealers **sold** the options at that wall | the **brake** reading of both walls |
| **Use when** | walls 3×+, price mid-range, no catalyst, **5+ DTE** | **≤2 DTE** (ideally final 24h), 50+ pips from MP (20+ pts indices), no catalyst | convincing break + catalyst, clean not choppy | a technical setup exists |
| **Entry** | at a wall on momentum exhaustion | below MP on stabilisation / above on exhaustion | 20+ pips beyond the wall | — (filter) |
| **Stop** | beyond the wall (10–20 pips FX) | beyond the nearest wall | back inside the broken wall | — |
| **Target** | max pain, then opposite wall | max pain | next major OI level | — |
| **Worked example** | long 1.1340, stop 1.1310, T1 1.1480, T2 1.1560 | short 1.1545, stop 1.1600, target 1.1480 | long 1.1600, stop 1.1570, target 1.1650 | — |
| **Risk : reward** | 30 : 140 (**4.7:1**) | 55 : 65 (**1.2:1**) | 30 : 50 (**1.7:1**) | base setup's |
| **Break-even win rate** | **18%** | **46%** | **38%** | — |

**What each break-even means, in the refresh's own words:**
- **F1:** *"that is what the neat picture has to do on your market: turn at the wall more
  than about one time in six. A ratio is not an edge. Count the turns."*
- **F2:** *"a reversion trade has to be right nearly half the time to pay, so this is the
  framework that most needs a count behind it. Over your last twenty expiries, how many
  finished nearer to max pain than they stood two days before?"*
- **F3:** needs 38% of breaks to carry on — the momentum question.
- **F4:** *"the easiest of the four to test, because it only sorts trades you already
  take."* Mark each trade aligned / conflicting / neither and compare after **50 trades**;
  *"if the aligned group has not done better, the filter has not earned its place."*

**MP pull by DTE, as claimed:** 5+ weak · 2–4 moderate · 1 strong · expiry day maximum.

**Break strength (F3):** weak = barely crosses, thin session, immediate reversal attempt,
no catalyst. Strong = **20+ pips beyond**, elevated volume, no immediate reversal, catalyst
present.

**The F1 → F3 switch on invalidation** is flagged: it *"changes the assumption about that
wall from brake to accelerator, **after the fact**."* And *"the bigger the wall the bigger
the squeeze"* holds **only** where dealers sold those options — *"where they own them, a
larger wall is a larger brake."*

### Position management

- **Targets:** walls and MP; three-tier scale-out (⅓ MP, ⅓ halfway, ⅓ at the wall/trail).
- **Stops:** *"a stop beyond a wall is protected only if the wall is a brake. If dealers
  sold those puts, the selling is heaviest just where that stop sits."* Measure the
  distance **in ATRs** too.
- **Sizing:** the framework sizes by conviction; the refresh notes the Volatility lessons
  size from **stop distance and fixed risk**, and that *"conviction is an untested input
  until your record shows that the aligned trades do better."*
- **Adjustment:** significant OI change mid-trade → reassess; the structure may be gone.

### The pitfalls — six, plus a seventh

1. Treating OI as absolute (*"whether it improves the odds at all is what your record has
   to show"*).
2. Ignoring time to expiry — **and which way**: gamma *gathers* at the nearest strike, so a
   far wall matters **less** at 2 DTE, not more.
3. Stale data — *"the count is always a day behind, so the levels are yesterday's **by
   design**. The mistakes are not recalculating basis, or forgetting big moves may have
   changed positioning."*
4. Over-complicating — 2–3 levels.
5. Fighting fundamentals.
6. Confirmation bias.
7. **(new) Assuming the side** — reading every wall as a brake, or every break as a
   squeeze, without having counted which your market does.

### Integration hierarchy

Fundamentals → direction. Technicals → timing. OI → *a map of where the hedging story
expects* stalls/acceleration/reversal. **Risk management decides how much any of it is
allowed to cost.** (Sentiment row rewritten: P/C *"counts puts against calls: context, not
a reading of mood."*)

### The record that settles it

Four columns: **the framework · the setup (entry, stop, target) · what the three levels
were that morning · the result in multiples of risk.** *"Thirty rows for one framework will
tell you more than any lesson can."*

---

## Key formulas & numbers (revision card)

- `Basis = futures − spot` · `Spot level = strike − basis` · JPY: invert first (`1/rate`).
- Carry check: `Spot × rate gap × days/360`. EUR/USD example run-off **0.64 pip/day**;
  roll jump ~**58 pips** for a fresh 91-day contract.
- **Max pain** = the **finish** minimising total writer payout: Σ below `CallOI ×
  (Finish−Strike)` + Σ above `PutOI × (Strike−Finish)`. **Not** "where call OI ≈ put OI".
- Wall naming: 1.5× weak · 2× moderate · 3×+ strong — *a description, not a probability*.
- P/C bands <0.7 / 0.7–1.0 / 1.0–1.3 / >1.3 — **no source; share-option convention; usually
  on volume**.
- Delta on 6E: 1 pip = **$12.50**/contract. Hedge at the strike = **half** the position.
- Gamma at the strike grows as **1/√t**: ~**5.5×** from 30 DTE to 1 DTE. Far from the
  strike it **falls** toward expiry.
- Break-evens: F1 **18%** · F2 **46%** · F3 **38%**.
- Scale: OTC derivatives **$846T notional** ≈ **2.66×** equities+bonds; **$22T market
  value** = **7%**. CME 6E ≈ **€28.6bn/day** vs OTC FX **$9.6T/day**.
- Month codes: F G H J K M N Q U V X Z. `6EU5` = EUR/USD Sep 2025 (and Sep 2035).
- Publication: preliminary ~**06:00 UK**, final ~**16:00 UK** (05:00/15:00 when clocks are
  out of step). **Changing from 1 Jan 2027.**

---

## Self-test questions (exam prep)

1. Define open interest and state the three ways a contract stops counting.
2. Two parties trade one contract: list the three possible OI outcomes and what each says
   about positioning. Then: OI rises 15,000 — how many new longs, how many new shorts, and
   what does the count say about which side was keener?
3. Price rises with falling OI — what's the usual reading, and what would you count before
   relying on it?
4. Decode `6BZ5`, `WE3U5` and `EUUQ5`. Which of the three is a future?
5. Futures 1.0842, spot 1.0825 — convert strike 1.0900. Then: 6J 0.006250, broker USD/JPY
   159.60 — convert strike 0.006211, and say which side of spot the future should sit on.
6. Why can't the basis be set once and forgotten? Give three reasons, one of which is about
   *which contract* you read.
7. You read the future off a free chart and spot off your broker in the same second. Why
   might the difference not be the basis, and how wrong could it be?
8. Define max pain, give the calculation **over finishing prices**, and work out whether
   the floor of the valley is flat for the L4 matrix.
9. State the 3× rule — and say what the multiple does *not* tell you.
10. Explain why a call wall might be resistance. Your answer must say **which side of the
    options the dealers are on**, and what their hedge looks like *at* and *beyond* the
    strike.
11. A dealer sold 8,450 calls struck at 1.1600. Price is at the strike, 5 DTE. How many
    futures do they hold, and how many do they trade per 10 pips? Is the hedge finished?
12. Short-gamma vs long-gamma: what does each do to moves? What does the gamma flip depend
    on, and when does it not exist at all?
13. The same OI, three assumptions about who holds it. Give the hedging response to a
    10-pip rise under each, for the L4 matrix at 1.1420.
14. Why can't one position create resistance at a wall and then fuel a squeeze through it?
15. From 30 DTE to 1 DTE, what happens to gamma **at** the strike and **150 pips away**?
    What does that mean for a distant wall on expiry eve?
16. For each of F1–F4: precondition, stop logic, **what it assumes about dealers**, and the
    break-even win rate.
17. What distinguishes a weak wall break from a strong one (four criteria)?
18. Yesterday's put wall bounced price; today its OI is down 27%. State the framework's
    expectation — and the test that would show whether it holds.
19. Where do stops belong relative to walls, and under what condition is that
    "structural protection" rather than the worst place to put them?
20. What four columns does a record need to tell you whether a framework works?

---

## Future research ideas & areas of interest

A queue, not conclusions. The refresh **supplies pre-registerable tests** for several —
noted where it does. Run anything here through `research-protocol`, and check
`cog-knowledge` for what has already been tried.

1. **Wall behaviour in FX:** track converted 6E/6B call and put walls daily — touch rate,
   and what follows a touch (stall/reverse vs break). Benchmark against round numbers or
   pivots at similar distances. **F1's bar is explicit: the wall must turn price more than
   ~1 time in 6** (18% break-even at 4.7:1).
2. **Brake or accelerator (L5 Fig 5 — the headline new test):** for each expiry where price
   began within 50 pips of the largest strike, measure the last 5 days' high-to-low range
   and the finish location, against the usual range. Narrower + finishes at the strike ⇒
   brake; wider + finishes away ⇒ accelerator; no difference ⇒ no information.
   **This is the test that decides whether any wall framework can work at all**, and it is
   pre-registerable as written.
3. **Max-pain magnetism:** around monthly expiries, how close does settlement land to max
   pain vs where price stood 24–48h earlier? **F2 needs ~46% of such trades to pay**, so
   measure the *rate*, not just the average distance. Note the flat valley floor: max pain
   ±1 strike may be indistinguishable. Evidence base is shares-only
   (Ni/Pearson/Poteshman 2005).
4. **OI-change dynamics:** does "wall weakened after a defence → next test breaks" hold?
   Needs **self-collected daily OI history** — the heatmap serves no history. Start
   capturing early. (Check what `js/oi.js` already persists.)
5. **Gamma flip, honestly:** the flip level is **assumption-dependent** (1.1489 on the
   share convention; mirrored on the mirror; **non-existent if dealers sold everything**).
   Worth computing all three/four and asking whether realised volatility differs either
   side of *any* of them — and reporting the assumption with the number, always.
6. **Who actually holds the strikes (the question under everything):** what data could pin
   down dealer positioning in FX options — CFTC COT, CME participant breakdowns, anything?
   **Until this is answered, every wall claim has a free parameter.** Highest-value item
   on this list.
7. **Basis stability:** how much does the 6E basis wobble intraday and into expiry, and how
   large is the roll jump in practice? That sets the error bar on every converted level —
   *are walls lines or zones?* The refresh gives the theoretical shape (0.64 pip/day
   run-off, ~58-pip roll jump) to check against.
8. **Quote-delay error:** quantify what a 10-minute-late futures quote does to a measured
   basis on real data (the lesson's simulated answer: ±7.6 pips worst case). Decides whether
   delayed feeds are usable for level conversion at all.
9. **P/C ratio:** do the (sourceless, share-derived, volume-convention) bands line up with
   anything measurable in FX? Test the bands *as stated* and expect to kill them.
10. **Confluence with existing level sources:** does an OI wall coinciding with a level this
    codebase already computes (pivot, VAH/VAL, round number, prior high/low) behave
    differently from either alone? Natural fit for the confluence scorer.
11. **CME vs OTC:** CME 6E ≈ €28.6bn/day against $9.6T/day OTC FX. How representative is
    listed OI of total FX option positioning, and where are OTC strike concentrations
    published (DTCC, bank flow notes)?
12. **Weeklies vs monthlies:** how much structure do FX weeklies add in the final week, and
    do weekly walls behave like monthly ones? Note the weekday-coded families and that
    monthly expiry is **not** reliably the third Friday.
13. **Reading list:** Ni, Pearson & Poteshman (2005) on expiry pinning;
    **Baltussen, Da, Lammers & Martens (2021)** on intraday momentum and short-gamma
    hedging across 60+ futures markets including currencies; Barbon & Buraschi on dealer
    gamma imbalance; SqueezeMetrics' GEX paper (and its stated assumption);
    SpotGamma methodology — and whatever exists for **FX** rather than equities.

## Real-time implementation ideas (this codebase)

- **`js/oi.js` already exists** and goes well beyond these notes (parsing, walls, max pain,
  GEX profile, flip root-find, term structure, basis shift to spot). Treat the course as
  background for it, not a spec. **Its `oiCalcMaxPain` already implements the refresh's
  corrected formula** — it was these notes that were wrong, not the code.
- **Audit against the refresh:** check how the GEX profile signs calls vs puts and whether
  the dealer-positioning assumption behind it is **stated at the point of display**. A flip
  level shown without its assumption is the single most misleading number this material can
  produce.
- **`cme_oi` level source:** a Tier-2 brick in `js/levelSources.js` emitting `Level[]` —
  `{ price, kind: 'call_wall'|'put_wall'|'max_pain', weight }` — through the existing
  `levels(ctx) → Level[]` contract, so the confluence scorer and `levelChart.js` consume OI
  levels like pivots or VWAP.
- **Basis-conversion helper:** pure function (futures px, spot px, strike → spot level)
  with the JPY inversion, **plus the carry-sum check** as a sanity assert and a **staleness
  guard** on the futures quote. Register in `LEGO_MODULES.md` if built.
- **Daily OI snapshot capture:** scheduled job storing per-product (strike, expiry, call OI,
  put OI) rows to R2 each day — research ideas 1–4 all depend on it, and CME serves no
  history. **Capture the preliminary/final distinction and the publication timestamp**, or
  the history will have a lookahead hole at the 06:00/16:00 UK boundary.
- **Validation:** anything strategy-shaped goes through the standard harness (costs on,
  IS/OOS split, A/B vs incumbent), like every other engine here.

---

*Next revision: after doing one full manual pass of the Lesson 6 ritual on live 6E data,
and after running research idea 2 (brake or accelerator) — which is the one that decides
whether the rest of the material is worth building on.*

# Desk Terminal: whole-site map (draft for one approval)

Drafted 30 Dec 2026 from: the ten reviewers' records of every tab (29/30 Dec), the three reviews of the rebuilt Today tab (30 Dec),
the tab files in `js/terminal/`, and `plans/OWNER_DECISIONS.md`. Nothing here is built. Nothing here is deleted: every panel is marked
**lead** (first screen), **keep** (open, below the lead), **fold** (still on its tab, shut to one line, one press opens it),
**move** (to another tab), **merge** (drawn inside another panel, keeps its Access switch) or **retire** (off every tab, opens from the Access page list).
Where a panel was asked for by the owner, the request and its date sit beside the proposal.

Sections: 1 the spine, 2 every tab, 3 one home per quantity, 4 what is missing, 5 build order, 6 conflicts with your written decisions.

## 1. The spine

The morning is one walk, left to right along the tab bar, and each tab ends by handing you to the next:

**Today** (which currencies and pairs matter this morning) -> **Currencies** (why each one is strong or weak: rates, data, positioning)
-> **Markets / Pair** (one market: its levels, the size of its day, its events, its cost) -> **Rates** and **Macro** (the evidence behind the why)
-> **Calendar & News** and **Options** (what is coming, and how the option book is placed) -> **Record** (were the reads right).

The same market stays selected the whole way (the "linked selection" the terminal already has), so a pair picked on Today is the pair the Pair page,
the rate-gap chart, the calendar filter and the options tab open on.

### The top-level tabs today, and the one question each should answer

| Nav button | Pills under it now (tab id) | The one question |
|---|---|---|
| Today | Overview (`overview`), Changed (`changed`), Chain (`today`), Trader's read (`read`) | Which currencies and pairs matter this morning, and how big a day is it? |
| Markets | Assets (`assets`), Monitor (`monitor`), World (`world`), Pair (`pair`), Deep dive (`deep`), Chart (`kchart`), River (`river`), Correlations (`corr`), Insight (`insight`) | For the one market I picked: where are the levels, how much of the day is left, what is due, what does it cost? |
| Currencies | Currencies (`ccy`) | Why is each currency strong or weak: rates, data, positioning? |
| Macro | Economy (`macro@economy`), Credit & liquidity (`macro@credit`), Markets & FX (`macro@markets`) | Is the economy and the plumbing behind each currency getting better or worse? |
| Rates | Rates & central banks (`macro@policy`), Curve & yields (`macro@rates`) | What are central banks priced to do, and did the rate gaps move? |
| Options | Options (`options`), Positioning (`pos`), OI Replay (`oireplay`) | How is the crowd placed, and where does the option book sit (a lens, never a signal)? |
| Calendar & News | Calendar (`cal`), News (`news`), Helix Live (`live`) | What prints today and this week, how big is it usually, and what has been said? |
| Record | Calls (`overview@desk`), Book & history (`charts`), Analytics (`ana`), Replay (`replay`) | Were the reads right, and which panels have earned trust? |
| More | Workspace (`workspace`), Media (`media`), Info map (`infomap`), Data status (`datastatus`) | Is the site itself healthy, and my own tools. |

### Two changes to the spine that the reviews argue for (both are yours to accept or refuse; see section 6)

1. **Rates before Macro in the bar.** Every reviewer who asked "why did this currency move" was sent to the 2-year gap and to what central banks are priced
   to do. That is the Rates tab. Growth, credit and plumbing are the second layer of "why". Proposed bar order:
   Today, Currencies, Markets, Rates, Macro, Calendar & News, Options, Record, More.
2. **Pair is the stage, not Markets as a whole.** Markets has nine pills and opens on Assets (51 cards). The walk needs to land on ONE market.
   Proposed pill order: Pair, Chart, Monitor, Assets, World, Deep dive, River, Correlations, Insight. A press on a pair anywhere on Today or Currencies opens Pair on that market.

What the reviews say is missing between the tabs today (the reason the first Today build did not help him decide): Today names the strong and weak
currencies but no row says why (that is on three other tabs); Currencies has the why but no chart and a wrong "next release"; Pair has the levels but two
different sizes of day and two sets of lines; Rates never says what repriced; nothing links a print on the Calendar to the pair it moves. The hand-off lines below close those gaps.

---

## 2. Every tab, one at a time

Key: **lead** / **keep** / **fold** / **move** / **merge** / **retire**. "Owner:" quotes the request. "Review:" is the reason, with the reviewer (rv01 to rv10 = last night's ten; tA, tB, tC = this morning's three on Today).

### 2.1 TODAY > Overview > Today

**Question:** Which currencies are strong and weak, which pairs does that put in play, and how big a day is it?
**First screen (lead):** one pairs table, the bigger-day line as its header, a five-tile glance row. About a screen and a half in all.
This is the build you approved this morning (Owner, 30 Dec: "Yes, build those five changes on Today"); the map only adds the hand-offs.

| Panel (surface) | Mark | Reason |
|---|---|---|
| Currencies and pairs today (`panel.ov.fxmorning`) | **lead** | Review: all three say it answers "is euro strong" in ten seconds and its numbers hold. Add strength today / one day / one week and the desk's view per currency (approved change 1), and one descriptive "so today" sentence per pair (approved change 2, never labelled a tested signal). Always show the major pair of the strongest and weakest currency (USD/JPY was left out on its biggest day, tA). |
| Morning sheet board (`panel.ov.morningboard`) | **merge** into the pairs table | Owner, 30 Dec: "one pairs table in place of the strength panel and the Morning sheet board". Review: 11 of 16 level cells said "traded", the release sat in eight cells (tC). Its level ladder lives on Pair > Morning sheet. |
| Bigger-day signals (`panel.ov.sizesignals`) | **keep**, as the header line of the pairs table | Owner, 23 Dec: "wire in the others now"; 30 Dec decision 4: brought to Today. Review: "the only panel on validated rules" (rv01), but it was "a single grey line two screens down" (tC). |
| At a glance (`panel.ov.glance`) | **keep**, cut to five tiles: moved, priced, released, how far, crowd | Review: "eight questions, one card, honest footer" (rv01); tile 6 repeats the lead card, tile 8 is empty or wrong ("1 of 51" while every panel says no call). Owner, 30 Dec decision 3 put it first; his later row the same day puts the currencies answer first. |
| What moved and why (`panel.ov.movedwhy`) | **keep**, as the ONE "what moved" ranking | Approved change 3. Review: three leaders on three scales (EUR/JPY, Hang Seng, DAX; tA, tB, tC). One clock (00:00 London), one size (share of the median day), cause shown only when matched. |
| Overnight moves (`panel.ov.overnight`) | **merge** into the what-moved ranking as its "other markets" row (S&P, Nasdaq, DAX, DXY, US 10-year, gold, oil) | Folded 30 Dec. Review: tA and tC ask for it as one thin row, not a separate strip with its own "biggest mover". No dated request found in the code. |
| Releases ahead (`panel.ov.releases`) | **merge**: the next release goes once in the table header; the briefs **fold** | Review: the same release printed five to twelve times on the page. Hand-off to Calendar. |
| Rates overnight (`panel.ov.ratesnight`) | **fold** (as now), its bar printing the verdict ("nothing unusual" / "GBP gap -21bp") | Owner, 22 Dec: "one answer per quantity, every number dated". Review: seven rows of "source not updated"; it is the Rates tab's job (rv01, tC). |
| The desk's regime read (`panel.ov.regime`, `panel.ov.regime-lists`) | **fold** (as now) | Review: untested commentary, code names in the text, lean lists say "none" beside a ranking (rv01, tB). |
| The wire (`panel.ov.wire`) | **fold** to its first lines (as now) | Owner, 30 Dec decision 5: "news wire folded to five lines"; 29 Dec: remove the arrows, keep the headlines. Review: stale footnote about arrows that are gone. Hand-off to News. |
| Desk alerts (`panel.ov.alerts`) | **move** the laptop, podcast and feed notices to More > Data status; market alerts stay, folded | Owner, 30 Dec decision 7. Owner, 4 Nov: one Telegram message per state change. |
| Risk flags over time (`panel.risk.strip`) | **fold** to one line when none is on | Review: history, not morning (tB, tC). Owner, 21 Dec: the flags that are on as chips, the rest in one quiet line. |
| World stress strip (`widget.worldstress`) | **move** below the answer on Today (stays one line) | Approved change 4. Owner, 24 Nov: "The World stress box folds to one line". Review: "RED" above "Risk-on" with no explanation (tA, tB): the line must name both. |
| The money globe 3D (`widget.globe3d`) | **move** below the answer on Today; open from Rates and More elsewhere | Approved change 4. Review: "keep the fold on Macro or Rates, not on every tab" (rv10); headline "3 of 38 cut" while 21 hiked (rv02). |
| The desk's world, map and its 11 layers (`panel.ov.hero`, `widget.ovl.*`) | **fold** at the foot (as now) | Review: two globes and three "USD strongest" lines (rv01). The one-line "desk's world" bar becomes two labelled lines: the desk's view, and price since midnight. |
| Data: what is live (`.lv-speeds`) | **fold** at the foot | Review: the count jumped from 3 to 15 in three minutes (tC); one count, from Data status. |
| Calls link card | **keep** at the foot | Hand-off to Record > Calls. |

**Hand-off:** a currency chip opens Currencies on that currency. A pair row opens Pair on that market. The glance "priced" tile opens Rates; "released" opens Calendar; "crowd" opens Positioning.

### 2.2 TODAY > Overview > Currencies (a section of the Overview)

**Question:** the same as the Currencies tab, which is why it should not exist twice.

| Panel (surface) | Mark | Reason |
|---|---|---|
| Currency strength, desk ranking (`panel.ov.strength`) | **merge** into the pairs table's "desk's view" column | Since 29 Nov it is one line and a link. Review: "one good chart, two pointers" (rv01). |
| Currency strength, price (`panel.ov.ccystrength`) | **merge** into the pairs table | Same: a pointer. Owner, 22 Dec: one currency-strength read. |
| Analyst read vs price read (`panel.ov.priceread`) | **move** to the Currencies tab, under "Each currency in one line" | Review: "one chart that shows agreement at a look" (rv01); it is the "desk agrees / price only" mark the Today table needs to link to. |

With its three blocks placed, this section's pill goes away on its own (a section with no block is not offered).

### 2.3 TODAY > Overview > Risk & markets

**Question:** Is the mood risk-on or risk-off, and is anything stressed?
**Lead:** Daily stress flags, with the core risk word first.

| Panel (surface) | Mark | Reason |
|---|---|---|
| Daily stress flags (`panel.ov.riskstate`) | **lead** | Review: merge "Risk flags over time + Daily stress flags + stress strip into one risk card with the core word first" (rv01). |
| Emerging markets gauges (`panel.ov.em`, card 1) | **keep** | Market data; not criticised. |
| China and emerging markets (`panel.ov.em`, card 2) | **move** to Macro > Economy | Review: "the one real economy panel here" (rv01); Economy has China as one row in the last fold (rv06). |
| The day's shape (`panel.ov.dayshape`) | **fold** until it has a record | Owner, 30 Dec decision 6. Review: "never produced one" (rv01, rv10). |

**Hand-off:** Macro > Credit & liquidity (why a tile is red, in basis points) and Macro > Markets & FX (the state of the market).

### 2.4 TODAY > Changed

**Question:** What is different from yesterday?
**Lead:** "Since you last looked", ranking every kind of change (prices, yields, stress, pricing, calls), not only strength scores.

| Panel (surface) | Mark | Reason |
|---|---|---|
| Since you last looked (`panel.changed.since`) | **lead** | Review: lists strength scores only; "gold, oil and yields never appear"; does not refresh while open (rv02). |
| What changed since the previous book (`panel.changed.cards`) | **keep** | Card flips: what changed in the lean. |
| Currency read, previous to now | **fold** when unchanged | Review (rv02). |
| World stress now | **merge** into the stress strip; here show only the tiles that changed | Review: "beyond -30bp: EUR -3bp, JPY -7bp, CHF -37.5bp. Only CHF is" (rv02). |
| Morning thesis vs evening reality (`panel.changed.thesis`) | **move** to Record | Review: "honest content, but 1,305 px tall, in the wrong group, and it leaves dead copies" (rv02). |
| Paper trades on the watcher's alerts (`panel.changed.paper`) | **move** to Record | Same: it is a record. |

**Hand-off:** each changed line opens the tab that owns it.

### 2.5 TODAY > Chain

**Question:** Which of the usual links between markets are holding, and which broke?
**Lead:** the chain board, with the Timeline beside it.

| Panel | Mark | Reason |
|---|---|---|
| The chain board (`tab.today`) | **lead** | Review: "the clearest picture of what is pushing what" (rv02). Its dollar is a 24 Dec print: it must read the one dollar (section 3). Owner, 24 Dec: rare links are drawn, never counted. |
| Timeline | **lead**, second | Review: "how we got here and what is next" (rv02). |
| The week ahead | **merge** into the Timeline, fed by the Calendar's list | Review: "a false 'nothing left'" while FOMC minutes were due that evening (rv02). |
| The read (four windows) | **fold** when older than two sessions | Review: 41 to 50 days old, "stale and loud about it" (rv02). |
| Link list, quiet, fading, diverging; link drawer | **keep** | Carries the two-year record behind each arrow. |
| Global read | **fold**; its pair table shuts when every row is the same | Review: "the same 45-word plan nine times", internal names (rv02). |
| Global read > Data problems | **move** to More > Data status (keep here only the lines that alter a figure) | Review (rv02). |
| Day read | **move** to Record | Review: "a tool it says failed, still holding a card" (rv02). |
| Desk watch | **keep**, split into "new this week" and "standing backdrop" | Review: six-month-old BIS facts share a "firing" list with a two-day-old break (rv02). |
| Precedent | **fold** when no row qualifies | Review: it rightly declines on too little data (rv02). |

**Hand-off:** a link opens Pair (the market at its end) or Rates (the yield at its start).

### 2.6 TODAY > Trader's read (owner only; hidden from the desk login as trade-like)

**Question:** Is there one macro story today, and did other markets confirm it?
**Lead:** the story header (four windows). All five cards **keep**: Story header, Follow-through, Two clocks, Crowded and exposed, News against price.
Review: the most finished tab of the group (rv02); the Follow-through dollar is the same stale bar as the Chain's; the foot says "none is tested" beside a TESTED chip.
**Hand-off:** Crowded and exposed opens Positioning; News against price opens News.

### 2.7 CURRENCIES

**Question:** Why is each currency strong or weak: its rate and what is priced, its data, who is positioned?
**First screen (lead):** "Each currency in one line" (eight rows), with the strength board beside it.

| Panel (surface) | Mark | Reason |
|---|---|---|
| Each currency in one line (`panel.ccy.lines`) | **lead** | Review: "the whole tab in eight rows, all dated" (rv06). Each cell becomes a link: rate to Rates, release to Calendar, funds to Positioning. Its surprise figure must be the one surprise score (Owner, 30 Dec: "one surprise score on display (the core's)"): today the same print reads +4.0 here and +3.0 on the grid. |
| Currency strength board (`panel.ccy.strength`) | **lead**, second | Owner, 3 Dec: "today" is since 00:00 London; 22 Dec: one currency-strength read. Review: "immediate, honest about its noise floor" (rv06); a label overprints on all eight rows. |
| Who has out-run whom (`panel.ccy.strength`) | **keep** | Review: reads quickly; half the grid mirrors the other half (rv06). |
| Analyst read vs price read (`panel.ov.priceread`) | **keep** (arrives from Today, 2.2) | The "does the desk agree with price" picture. |
| The dollar (`panel.ccy.dollar`) | **keep**, third | Review: good; "next US release" is only the next high-impact one; a third of the card is empty, no price line (rv06). The one home of the dollar figure (section 3). |
| Shut or closing early (line) | **keep** as a chip at the top, shown only when a desk is shut | Review: holidays on the wrong day (rv06). |
| Record bar and order switch (`tab.ccy`) | **keep**, directly above the cards | Review: "tells the reader not to trust the words" (52%; rv06). |
| The eight currency cards (`tab.ccy`) | **keep**, each cut to a sentence | Review: text walls; a reason "withheld" on the card is printed in full lower down (rv06). |
| What's priced vs what the desk thinks (`panel.ccy.pricedvsdesk`) | **keep**, drawn as bars | Review: "RBA -47bp against the Fed's +57bp stands out" (rv06). Hand-off to Rates. |
| The desk's currency read by country (map) | **fold** (as now) | Owner, 29 Dec: "fold the currency map". Review: "third drawing of the same eight reads". |
| G10 factor scorecard | **fold**, last | Review: every column untested, null or too little data; right as reference (rv06). |
| Pop-up: Rates and read; Macro picture (`panel.ccy.macrostrip`) | **keep** | Review: best "why" per currency, but "Next, 9 days ahead: none" is wrong: the calendar holds payrolls, ISM, Swiss CPI (rv06). Read the Calendar's list. |
| Pop-up: Pairs on this currency (`panel.ccy.expressions`) | **keep** (owner only; hidden from the desk login as trade-like) | Owner, 13 Nov: the desk login sees nothing that reads as a trade instruction. |
| Pop-up: How the bank's tone has moved (`panel.ccy.tone`); Key drivers; On the wire | **fold** inside the pop-up | Review: drivers are shared paragraphs with two false statements (rv06). |

**Hand-off:** each row ends in "pairs on this currency" (opens Pair on the widest-gap pair) and "the evidence" (opens Rates on that bank, Macro > Economy on that country).

### 2.8 MARKETS > Pair (proposed first pill of Markets)

**Question:** For this one market: where are today's lines, how much of the day is left, what is due, and what would change the read?
**First screen (lead):** header strip, Morning sheet, one chart. It ends in one descriptive line: call or no call, room left, next untouched line, next release.

| Panel (surface) | Mark | Reason |
|---|---|---|
| Header strip (price, range used, nearest levels, call, next release, what drives it) | **lead** | Review: "the whole market in one row" (rv04). |
| Morning sheet (`panel.pair.sheet`) | **lead** | Review: "how far, what is on the way and what is due in one card" (rv04). Lines and size of day are the QLIKE per-line lines (Owner, 30 Dec: "use the qlike export lines as those have been through multiple levels of validation"), set at midnight and held all day (decision 2). |
| Candle chart with forecast lines (`panel.chart.signalnoise` switch) | **lead**; one chart shared with the Chart tab | Review: Pair drew 29 Dec lines undated while Chart drew a 30 Dec stand-in (rv04). Owner, 26 Dec: signal / noise is an option on each chart (stays a switch). |
| Sessions so far / When it usually moves / Around it | **keep** | Review: "the hour strip is the best small visual on the page" (rv04). Owner, 4 Dec: Asia is 00:00 to 06:00 London. |
| Levels, highest first | **merge** into the Morning sheet | Review: the same 16 rows (rv04). |
| Level engine (`panel.insight.reach`) | **move** here from Insight, market already chosen | Review: "the only board that gives a number usable for a target or stop", hidden on Insight (rv05). How far, never which way. |
| Releases ahead (fold); Surprises line (`panel.pair.surprises`) | **merge** into one "due and just printed" line | Review (rv04). Hand-off to Calendar. |
| Headline line above the chart | **fold** | Review: undated, not the newest, "one loud double arrow that later headlines contradict" (rv04). Owner, 29 Dec: arrows removed. |
| The call (fold) | **keep**, folded | Owner, 29 Nov: the call leads as direction; size and plan folded under "Levels & trade plan". |
| Rates + Rate gap against price (`panel.pair.rategap`) | **keep** as one summary row; the card is in Deep dive | Review: "the model for other panels" (rv04). Hand-off to Rates. |
| Options, positioning and lines | **keep** as one summary row; the card is in Deep dive | Review: duplicated on Pair and Deep dive (rv04). Hand-off to Options. |
| What drives this (`panel.pair.driveshort`) | **keep**, short form | Review: four panels answer in four vocabularies; merge "The desk's view" into it (rv04). |
| The desk's view (group analysts) | **merge** into What drives this | Review (rv04). |
| Deep read / Desk version; About the chart; More on this market | **fold** | Paid buttons and reference. |
| Market picker, favourites (`panel.pair.favourites`) | **keep** | Owner, 10 Nov: one market selector per tab; 26 Nov: NQ, gold and S&P first. |

**Hand-off:** "why" opens Currencies on the two currencies; "evidence" opens Rates (the gap chart's pair) and Deep dive; "due" opens Calendar filtered to the pair; "were these lines right" opens Record.

### 2.9 MARKETS > Chart, Deep dive, River

- **Chart** (`tab.kchart`). Question: the same market, bigger. **Keep** as the full-size copy of the Pair chart, one line source. Owner, 17 Dec: a standard chart "whose one extra feature is the QLIKE lines". Review: the "Best per line" switch reads OFF while drawn; tags pushed off their prices on NQ (rv04). Practice account **keep**.
- **Deep dive** (`tab.deep`, 13 cards `panel.deep.*`). Question: the reference behind one market. **Keep** as the detail page Pair links to. Open: Rates and rate gap, Fair value, Positioning, Carry and options, Session hours, News, Global Read. **Fold** as reference: Short-term fair value, Autocorrelation ("Memory in prices"), Lead-lag ("Who leads this market": "18 lines of failed tests"), Precedent. **Move** "Research that names this market" (`panel.deep.res`) to the Research hub link: "internal project names, cut text, 2,300 px, no result" (rv04).
- **River** (`tab.river`). Question: how far could the rest of today go? **Lead:** Live. **Keep** From 07:00, Scorecard, Tree. **Move** Open trades to Record (it shows the book's joint risk; its R figures are multiplied by size without saying so, rv04). Owner, 14 Dec: "How far only, never which way."

### 2.10 MARKETS > Monitor, Assets, World

- **Monitor** (`tab.monitor`). Question: all my markets on one line each: what moved, how much of the day is used? **Lead:** the Monitor table, with "room left" added. **Keep** Levels and sessions today. **Fold** Levels & trade plan (as now). **Move** "When markets move" here from Assets. Review: "every market on one honest line"; LAST and the move come from two reads (rv03).
- **Assets** (`tab.assets`). Question: what does the bias system say on each market? **Lead:** strength line, record line, filters, the cards. **Keep** the vol clock with the Daily Read's forward record ("size, tested, stated as size only"). **Merge** "What the dials say" and the Options pointer into the So-what strip. **Move** The wider market and EM and credit to World. **Move** Memory in prices and Who leads whom to Record as reference, one line left. Review: the card ladder is yesterday's until the morning run but says "today's" (rv03): the midnight QLIKE lines fix it. Owner, 18 Nov: a grey card must not read as a call. Trade lines (`panel.asset.plan`, `panel.asset.size`) stay owner only.
- **World** (`tab.world`). Question: what did the rest of the world do? **Lead:** World monitor. **Keep** FX performance, Currency against currency. **Merge** What moved and why (`panel.world.movedwhy`) with Today's one ranking (same data, ten rows here). Receives The wider market, EM and credit, and VIX, MOVE and credit spreads (already held; rv03).

**Hand-off (all three):** a row or card opens Pair on that market.

### 2.11 MARKETS > Correlations, Insight

- **Correlations** (`tab.corr`). Question: are two of my markets the same bet? Order: Matrix, Factors, Rolling, Hedges, Regimes. **Lead:** Matrix with a header that reads the window on screen ("the headline describes a link that has already gone", rv05). **Merge** "Changed most" and "At an extreme" into one list; **merge** the two hedge cards behind a Today / multi-day switch. **Fold** Book hedge while empty and Regimes > EUR/USD trend. The hedge finder (`panel.corr.hedges`) stays owner only (trade-like).
- **Insight** (`tab.insight`). Question: what is unusual across markets this morning? **Lead:** Cross-asset Moves and the Unusual stories on one screen, opened each morning (not on the last board used).

| Insight board (surface) | Mark | Reason |
|---|---|---|
| Cross-asset moves (`panel.insight.matrix`) | **lead** | "23 markets, three horizons... readable in five seconds" (rv05). Its correlation half **merges** into the Correlations matrix (one engine, one list). |
| What is unusual now (`panel.insight.unusual`) | **lead** | Ranked, dated, checks whether the count itself is ordinary. |
| Risk flags with their evidence (`panel.insight.flags`, `panel.risk.strip`) | **keep**; cards **fold** while all are off | "The clearest tested / untested marking in the slice" (rv05). |
| Gold board (`panel.insight.gold`) | **keep** | Linked from the gold Pair page. |
| Spreads and ratios (`panel.insight.spreads`) | **keep**; ladder folded | Gold / DXY uses the broad dollar, words contradict the detail (rv05). |
| Momentum (`panel.insight.roc`), Sector rotation (`panel.insight.rotation`) | **fold** | Rotation's words contradict its own column (rv05). |
| Currency matrix (`panel.insight.fxmatrix`) | **merge** into Moves | "A whole pill for one line and a link" (rv05). |
| Level engine (`panel.insight.reach`) | **move** to Pair | See 2.8. |
| World economies (`panel.insight.economies`) | **move** to the head of Macro > Economy | (rv05, rv06). |
| Bank credit by quarter, BIS (`panel.insight.bis`) | **move** to Macro > Credit & liquidity | (rv05). |
| Evidence week (`panel.insight.evidence`) | **move** to Record, one line left | "Honest and valuable content... about 31,000 px when opened" (rv05). |

### 2.12 RATES > Rates & central banks

**Question:** What is each central bank priced to do, and what repriced since yesterday, last week and last month?
**First screen (lead):** one line on the world rate cycle and what is due today, then the one-row-per-bank summary with a "changed" column, then the pair-by-pair path gaps.

| Panel (surface) | Mark | Reason |
|---|---|---|
| Rates & central banks, one row per bank (`panel.macro.cbsummary`) | **lead**, with 1-week and 4-week change in the row | Review: "one screen, eight banks"; the changes "sit in tiny chips inside a folded duplicate" (rv08). |
| The world's rate cycle (`panel.macro.ratecycle`) | **merge** into the lead as its first line | A one-line pointer today. |
| The priced policy path, pair by pair (`panel.macro.pathdiff`) | **keep**, open, third | Review: the link from banks to pairs (AUD/USD path gap -104bp); context, not a lead (rv08). |
| Meeting by meeting, all eight banks (`panel.macro.cbpricing`) | **keep**; the one home of priced odds | Review: complete. The Fed's first step is measured from the range midpoint, so "90%" should be about 84% (rv08): one fix, six panels follow. |
| What the futures price, 3, 6 and 12 months (`panel.macro.cbfutures`) | **merge** into the meeting board | Review: 12-month pricing appears on six panels (rv08). |
| The Fed path against the yields (`panel.macro.fedyields`) | **keep**, folded; its last two folds marked reference | Review: "most space for moves of 1bp" (rv08). |
| The Bank of England priced path (`panel.macro.boepath`) | **fold** | Detail of one bank; two series drawn as the same grey dots. |
| Policy-rate differential (`panel.macro.ratediff`) | **fold** | An 8 by 8 reference table. |
| Central-bank statements board (`panel.macro.cbboard`) | **fold**, ranking table first, one card per bank under it | Review: "3,000px of machine text with trade language" ("bullish for CHF" on a description-only board; rv08). Owner, 13 Nov: nothing that reads as a trade instruction. |
| Central banks: the eight cards (`panel.macro.cbcards`) | **merge** into the summary as a "real 10-year" column | Review: duplicate; the real yield is missing for five of eight (rv08). |
| Speakers this week (`panel.macro.speakers`), Speech drift (`panel.macro.speechdrift`), FOMC day, the two windows (`panel.macro.fomcstrip`) | **merge** into one "central-bank calendar" card | Review (rv08). Hand-off to Calendar. |
| Taylor rule (`panel.macro.taylor`) | **fold**, marked reference | Owner, 29 Dec: "Yes, correct the ECB rate" (done). Review: Greek headings, "too easy" for all eight (rv08). |

**Hand-off:** a bank row opens Currencies on that currency; a pair path row opens Pair > rate gap against price; "due today" opens Calendar.

### 2.13 RATES > Curve & yields

**Question:** Did yields and the gaps between countries move, and was it real yields or inflation?
**First screen (lead):** The US curve today, then Global yields with each currency's own move beside it.

| Panel (surface) | Mark | Reason |
|---|---|---|
| The US curve today (`panel.macro.ratesboard`) | **lead** | Review: "clear chart and sentence". Says "+14bp over 20 sessions" where another panel says "+1bp over 28 days": one window (rv08). |
| Global yields (`panel.macro.globalyields`) | **lead**, second; the one home of the 2-year gaps | Review: "yields beside currency moves" (rv08). Owner, 3 Dec: GBP 2-year is a true 2-year from the Bank of England curve. |
| Rates overnight (`panel.macro.ratesnight`) | **keep**, stale rows folded | Review: z signs opposite to the moves; only USD and EUR had a fresh print (rv08). The same panel as Today's fold. |
| Real-yield layer (`panel.macro.realyields`), Expected inflation 5y5y and core PCE (`panel.macro.inflation`), US 10-year term premium (`panel.macro.termprem`) | **keep**, grouped as "what the 10-year is made of", beside the nominal curve | Owner, 28 Nov: "Real yields and breakevens sit beside the nominal curve, never in place of it." Review: term premium is "a line with no scale" (rv08). |
| The curve through time (`panel.macro.curve`) | **fold** | Its fed funds-2y row carries false dates (rv08). The SOFR-Euribor turn log is research reference. |
| Rates vs price, lag finder (`panel.macro.legchart`) | **fold**, marked reference | Review (rv08). |
| Japan: the JGB shock card (`panel.macro.jgb`) | **keep**, folded unless a light is on | Conditions only. |
| Fiscal events and Treasury auctions (`panel.macro.fiscalauct`) | **keep**; budgets fold under auctions | Review: "all three auctions this week were weak; nothing says so" (rv08). |

**Hand-off:** a country's yield row opens Currencies on that currency; the US rows open Macro > Economy (why yields moved).

### 2.14 MACRO > Economy

**Question:** Which way is each economy heading, and what did the last prints say?
**First screen (lead):** the eight economies side by side, open (today a fold), then the currency-by-indicator surprise grid.

| Panel (surface) | Mark | Reason |
|---|---|---|
| The eight economies, side by side (fold today) + World economies (`panel.insight.economies`, arriving from Insight) | **lead**, merged into one open card | Review: "Economy leads with the US alone; the eight-economy table is folded" (rv06). Owner, 27 Dec: euro GDP is the euro area's. Core CPI differs from the official print (OECD measure, unsaid; rv05). |
| Currency x indicator grid (`panel.macro.engines`) | **lead**, second | Review: "64 releases with size of surprise and age" (rv06). Uses the one surprise score (Owner, 30 Dec). Owner, 26 Dec: signal / noise is one output of the engines panel "where nothing is added up". |
| The headline word + Nowcasts (`panel.macro.nowcasts`) | **keep**, merged into one US card | Owner, 27 Dec: "One headline word each for credit, liquidity and growth." Review: the US is "Below trend", "Stagflation", "reflation" and "expansion" within one click (rv06). |
| China and emerging markets (`panel.ov.em` card 2, arriving from Today) | **keep** | 2.3. |
| High-impact releases, this week; Who is positioned; What the last releases did (`panel.macro.releases`) | **merge** the releases list into the Calendar's; **keep** "who is positioned" as a link to Positioning; last-releases **fold** | Review: "one row, both useful columns empty"; says one release in seven days while the calendar holds four (rv06). Owner, 10 Dec: a big release gets its own desk update. |
| Front-end rate legs (fold, `panel.macro.releases`) | **move** to Rates, after its dead contracts are replaced | Review: "contracts fixed at December 2026, most past expiry, stamped this morning" (rv06). |
| How releases ran, by volatility regime (fold) | **move** to Record | A study, not a morning read (rv06). |
| Macro scorecard (`panel.macro.scorecard`) | **fold** | The composite repeats on the grid, cards and pop-ups (rv06). |
| Leading indicators, OECD (`panel.macro.cli`) | **keep**, folded | Review: draw as a cycle map (rv06). |
| Growth and inflation: monthly momentum (arriving from Record > Book & history) | **keep** | Review: "growth sits misplaced in Record" (rv10). |

**Hand-off:** a country opens Currencies on that currency; a release cell opens the Calendar row for it.

### 2.15 MACRO > Credit & liquidity

**Question:** Is credit or dollar funding stressed, and is it getting better or worse?
**First screen (lead):** the headline word (credit, liquidity), credit spreads beside the 20-year Baa line, then the plumbing read.

| Panel (surface) | Mark | Reason |
|---|---|---|
| The headline word; "the credit measures disagree" bullets | **lead** | Owner, 27 Dec: one headline word each. The one home of the credit word: Today called 352bp both "wide, narrowing" and "tight and tightening" (tB, tC). |
| Credit spreads (`panel.macro.creditspreads`) | **lead**, second | Review: all six cells red although all six narrowed (rv07). |
| Baa over the 10-year Treasury (`panel.macro.creditliq`) | **keep**, beside the spreads ("this year" and "twenty years") | Review (rv07). |
| The plumbing read (`panel.macro.plumbing`) | **keep**, third | Review: "five steps that explain a hard subject, honest about its test" (rv07). Owner, 12 Dec: the liquidity gate is information only. |
| Financial conditions by region (`panel.macro.fci`) | **keep**, fourth | Review: the UK figure is one part of six and reads the wrong way; show no number below three of six parts (rv07). |
| Dollar plumbing, the whole table (fold) + Fed liquidity (`panel.macro.fedliq`) | **merge** into one fold | Reserves, reverse repo and the Treasury account are in both (rv07). |
| Dollar basis plus expected rate moves (`panel.macro.xccy`) | **fold**, reference | "Mostly noise by its own account" (rv07). |
| Credit Stress Index; Global liquidity, four central banks; Liquidity conditions (`panel.macro.creditliq`) | **fold**, reference | (rv07). |
| Credit cycle, BIS (`panel.macro.creditcycle`); Global bank credit, BIS (`panel.macro.bankcredit`) + Bank credit by quarter (`panel.insight.bis`, arriving from Insight) | **fold**, one BIS group | Quarterly backdrop. |

**Hand-off:** the red stress tile on Today lands here with its figure in basis points; funding rows open Currencies > The dollar.

### 2.16 MACRO > Markets & FX

**Question:** What kind of market is it (calm or stressed, one trade or many), and is today likely to be bigger than normal?
**First screen (lead):** The state of the market (eight lines), then Registered range edges with "Did the range lines hold?" under it.

| Panel (surface) | Mark | Reason |
|---|---|---|
| The state of the market (`panel.macro.states`) | **lead** | Review: "the whole morning in eight lines, each dated" (rv07). The regime opening sentence and the growth box merge into it. |
| Registered range edges (`panel.macro.regime`) | **lead**, second | Review: "the only tested, usable content, with its grade" (rv07). |
| Did the range lines hold? (`panel.macro.rangecoverage`) | **keep**, directly under the range edges (today the last fold but one) | Review: "tells the owner his own FX lines are too narrow (EUR/USD 60%, GBP/USD 58% against 75%)" (rv07). Its sentence is printed three times: once. |
| Live layer: Range used so far (`panel.macro.livelayer`) | **keep**, third | Owner, 23 Nov: "a moving dashboard that follows the day"; 22 Dec: range used has one definition. |
| Signal or noise (`panel.macro.signalnoise`) | **keep**, fourth | Owner, 26 Dec. Review: "shows that the dollar pairs are one trade" (rv07). |
| Live layer: Yields, live (implied) | **move** to Rates > Curve & yields | (rv07). |
| Live layer: Correlation of the majors; Correlation regime; How tightly the markets are moving together (`panel.macro.connected`) | **merge** into one correlation card, folded; link to Correlations | Three correlation cards (rv07). |
| Daily stress flags; Quiet or active; US growth x inflation; Seven lenses (`panel.macro.regime` folds) | **fold** | "27 of 30 cells empty"; the lenses bar says "dollar soft" while all seven currencies are lower against it (rv07). |
| The fear complex (`panel.macro.vol`: radar, VIX curve, skew, year tiles, 51-market volatility) | **keep**; the one home of VIX, MOVE and SKEW with one dated close | VIX is 15.6 and 15.43 on one page (rv07). Owner (told, 28 Dec): MOVE shows the last finished close. |
| Carry against volatility (`panel.macro.carry`), Fair value (`panel.macro.fairvalue`), Short-term fair value (`panel.macro.fxfv`), The trend basket (`panel.macro.trendbasket`) | **keep** as one "currencies" group, folded; rows link to Currencies | "The parts exist... in five places with no currency summary" (rv07). The trend basket shows its banked null. |
| Terms of trade (`panel.macro.tot`), Commodity currencies against their exports (`panel.macro.commodfx`), Commodity currencies and their commodity (`panel.macro.coupling`), Growth against fear (`panel.macro.copper`) | **merge** into one commodity-currency card, folded | Three cards on one subject; the "daily" table is mostly November prices (rv07). |
| Has this happened before? (`panel.macro.analogues`), Geopolitical risk (`panel.macro.gpr`), Policy uncertainty (`panel.macro.uncertainty`) | **fold**, reference | (rv07). |
| Option walls in expected moves (`panel.macro.walls`) | **move** to Options > Levels | (rv07). USD/CAD's stored move is a third of what it should be. |
| The SKEW index and the 2022 break (`panel.macro.skewhist`) | **move** to Record (a study) | (rv07). |

**Hand-off:** "bigger day?" returns to Today's header line (same dataset); a dollar-pair row opens Pair.

### 2.17 CALENDAR & NEWS > Calendar

**Question:** What prints today and this week, how big is it usually for my pair, and what is priced?
**First screen (lead):** today's list with a count of what is hidden, each row opening to its usual move; then the central-bank decision cards.

| Panel (surface) | Mark | Reason |
|---|---|---|
| Economic calendar grid (`panel.cal.ecogrid`) | **lead**, opening on today, with "7 lower-rated releases hidden" said | Review: the default hides Spanish flash CPI, Chicago PMI and five more with no count (rv10). The one home of "what is due" (section 3). |
| Row fold: how much this release usually moves its home currency | **lead** (inside the grid) | Review: "usable for sizing", the most valuable piece of the tab. FOMC Minutes are compared with Fed decision days (rv10): fix before it is leaned on. |
| Central-bank decisions (`panel.cal.decisions`) | **keep**, second | An empty line today; show the next meeting and priced odds per bank (rv10). Hand-off to Rates. |
| Event implied moves, next 7 days (`panel.cal.eventmoves`) | **keep**, third, each figure with its tenor | Review: "wrong history and a EUR/USD figure that is an artefact" (±0.13% is under a third of a quiet day; rv10). |
| Live surprises and the surprise strip (`panel.cal.surprisestrip`) | **merge** into the grid's Released filter | "None has printed since" against prints on the same tab (rv10). One surprise score (Owner, 30 Dec). |
| What is coming, day by day (list view) | **keep** as the grid's second view | |
| How past releases ran, by kind; Jobs reports, one score each; Expectations vs reality; Recent releases, sized (`panel.cal.drills`) | **fold** | Reference behind the row fold. |
| Earnings reported (`panel.cal.earnreported`); Earnings ahead (`panel.cal.drills`) | **keep**, folded outside earnings weeks | |
| Event replay (`widget.eventreplay`) | **keep** as a button on each release row | "Good practice tools for how a release unfolds" (rv10). |
| Release reactions (`panel.ana.fans`, arriving from Record > Analytics) | **merge** into the row fold | The same history shown twice (rv10). |
| Data surprises, 120 days by currency (arriving from Record > Book & history) | **keep**, folded | (rv10). |

**Hand-off:** a release row opens Pair on its home pair; a decision card opens Rates on that bank.

### 2.18 CALENDAR & NEWS > News, Helix Live

- **News** (`tab.news`). Question: what has been said, in a few lines per story? **Lead:** Top stories (tier 1, last 24 hours), today a fold. **Keep** story cards, capped at ten lines each ("about 17,000 px in one narrow column", rv10), Headlines on their own (folded), Saved searches (`panel.news.saved`). **Move** Sending settings to More. Owner, 29 Dec: no arrows on headlines, keep the headlines (right 35% of the time, the same as chance); 10 Nov: the news line says what the headline means for that market.
- **Helix Live** (`tab.live`). Question: what happened while I was away? **Keep** the stage. **Merge** "Everything today" onto Today as a "While you were away" line once the log survives a restart (it lost 02:20 to 02:58 after one; rv10).

**Hand-off:** a story's market chip opens Pair.

### 2.19 OPTIONS > Options

**Question:** How far do options say price can go today, and where does the book sit? A lens on positioning, never a signal (Owner, 4 Nov).
**First screen (lead):** the live gamma chart, The read's six tiles, and The day ahead.

| Panel (surface) | Mark | Reason |
|---|---|---|
| Live gamma chart (`panel.opt.gammalive`) | **lead**, first | Owner, 17 Dec: "On Options the live gamma chart stays first inside The read." (Review rv09 would put The read above it: not proposed.) |
| The read, six questions (`panel.opt.read`) | **lead**, beside or directly under the chart | Owner, 18 Dec (ported). Review: "the best-ordered block... the one block a newcomer could use" (rv09). |
| The day ahead (`panel.opt.ahead`) | **move** up into The read section | Owner, 20 Dec (ported). Review: "a clear cone with chances. Hidden in the fifth section" (rv09). |
| Fear gauge, VIX (`panel.opt.vix`) | **keep**, beside The read on NQ and the S&P | (rv09). |
| S/R zones (`panel.opt.srzones`), Option lines (`panel.opt.lines`) | **keep** (Levels) | Option lines: "clean table with distance in day sizes, touch chance and evidence". |
| Zones near price (`panel.opt.zones`) | **merge** into the live chart | (rv09). |
| Option walls in expected moves (`panel.macro.walls`, arriving from Macro) | **keep** (Levels), folded | 2.16. |
| Level orders, textbook (`panel.opt.orders`) | **fold** (as now), owner only | Owner, 30 Dec: "Level orders stays on Options, folded." (Review rv09 would move it to Record: not proposed.) |
| Dealer gamma (`panel.opt.dealers`), Gamma by price level (`panel.opt.gammaprice`) | **keep** (Dealers) | Bars are cut to one length without saying so (rv09). |
| What each level is made of (`panel.opt.ripple`), Strike against expiry (`panel.opt.heat`), Dealer hedge flow (`panel.opt.hedgeflow`), Greek layers (`panel.opt.greeks`), Through the day (`panel.opt.intraday`) | **fold**, reference | Owner, 20 to 22 Dec (ported). Review: "mostly empty rows, no figures"; "two heat maps with no units, about expired contracts" (rv09). |
| Calls against puts (`panel.opt.putcall`) | **keep**; also shown as one figure on Positioning | (rv09). |
| Options skew (`panel.opt.skew`), The terrain (`panel.opt.terrain`) | **keep** (Vol & structure) | The terrain opens as an empty black box on gold (rv09). |
| The IV smile (`panel.opt.smile`) | **fold** when more than a day old | Six days old; 41 in its replay (rv09). |
| The path (`panel.opt.path`), When the gamma expires (`panel.opt.expiry`) | **keep** (Path & time) | The path's gamma centre has two prices (rv09). |
| Exports (`panel.opt.export`) | **keep** | Owner, 20 Dec; 29 Dec: exports stop calling walls support/resistance. |
| Replays behind buttons: OI over time, OI drill, level walk, gauge replay, IV smile replay, ghost walk, path replay | **keep** as buttons | Practice tools; the gauge replay and OI drill count one settlement twice (rv09). |

**Hand-off:** "how far" figures open Pair (the same market's forecast day beside the options' day); "who is crowded" opens Positioning.

### 2.20 OPTIONS > Positioning, OI Replay

- **Positioning** (`tab.pos`). Question: who is crowded, and on which side? **Lead (new arrangement of held data):** one joined line per market: funds, retail, trend, options skew, so "funds at a three-year short in the euro while 63% of retail are long" is one row (rv09). **Keep** COT against the trend, Retail crowd ("the best-looking block of the slice"), Speculators across 36 futures (sorted by extreme; its box is cut at 17 of 36 rows). **Keep, open** Positioning history (`panel.pos.history`, folded today). Owner, 3 Dec: one COT scale, share-of-open-interest percentile. **Hand-off:** a market row opens Pair; a currency opens Currencies.
- **OI Replay** (`tab.oireplay`). Question: did the option lines matter on past days? **Lead:** the chart with "Real lines against ghosts" on top of the Selected day card. **Keep** Strikes through the day, Capture days, Replay mode, Blind day, Layers. **Fold** the Practice ticket until Replay is pressed. Bot trade markers **fold** (off by default, as now): Owner, 27 Dec: "run the backtest and add the trade markers"; 30 Dec: they "start switched off, one press away". **Hand-off:** Record.

### 2.21 RECORD > Calls, Book & history, Analytics, Replay

**Question:** Were the reads right, and which panels have earned trust?
**First screen (lead):** "Are these calls any good?" and one records table for the whole site (whose read, how many days, result, chance, verdict).

| Panel (surface) | Mark | Reason |
|---|---|---|
| Are these calls any good? (`panel.ov.callrecord`) | **lead** | Review: "honest, dated, stops misuse" (rv01, rv10). Owner, 27 Dec: calls in their own section reached from Record. |
| Today's book (`panel.ov.book`) | **keep**, its sentence built from the live count | "1 of 51 markets carry a call this morning" over a list with none (rv01, rv02, rv10). |
| The strongest calls (`panel.ov.playbooks`) | **keep**, owner only (trade-like); one line when empty | Owner, 13 Nov. |
| What could go wrong (`panel.ov.riskwarn`), The calls as one book (`panel.ov.bookintel`), What the calls add up to (`panel.ov.exposure`), Book against the tape (`panel.ov.booktape`) | **merge** into one "the calls as a book" card; **fold** to one line when there is no call | Five boxes "all empty today for the same reason" (rv10). Owner, 30 Dec decision 8: empty panels shrink to one line. |
| The calls' risk: factor risk, scenario map, correlation web (`panel.ana.risk`, `panel.ana.scenmap`, `panel.ana.web`) | **merge** with the card above | (rv10). |
| This week, the weekly strategist (`panel.ov.week`) | **fold** until it has a record | Owner, 30 Dec decision 6. "Never written" (rv10). |
| The desk run's own paper side (`panel.ov.record`) | **fold** (as now) | Owner, 22 Dec: the desk run's own ratings are not drawn. |
| The site's calls by currency (`panel.charts.bookflow`); Currency ranking vs realised (`panel.charts.ranking`) | **keep** | The 57% depends on an unstated tie rule (rv10). |
| The desk's record (`panel.ana.track`), Which layer earned it (`panel.ana.fall`), The desk's days (`panel.ana.days`), The desk's bias over time (`panel.ana.strength`), Analyst scorecard (`panel.ana.analysts`) | **keep**, rows of the one records table first, detail under | (rv10). |
| Vol forecast against what happened (`panel.ana.volfc`) | **keep**, with "Did the range lines hold?" linked beside it | The record of the forecast lines; it points to a "Forecast check" that does not exist (rv10). |
| Seasonality (`panel.ana.season`) | **keep**, folded | Moved here 29 Dec. |
| Growth and inflation momentum; Data surprises (Book & history) | **move** to Macro > Economy and to Calendar | "Record then holds only the past" (rv10). |
| Release reactions (`panel.ana.fans`) | **move** to Calendar | 2.17. |
| Arriving: Morning thesis vs evening reality, Paper trades (from Changed), Day read (from Chain), Evidence week (from Insight), River > Open trades, the release-by-regime study and the SKEW study (from Macro), Memory in prices and Who leads whom (from Assets) | **keep**, folded, under "studies and reference" | Each is a record or a study, not a morning read. |
| Replay (`tab.replay`: controls, chart and player, strength, the book then, levels, touches, coverage) | **keep** | "Good practice tools" (rv10). It describes, it never predicts. |

**Hand-off:** every panel on the walk that carries a "tested / untested" chip links to its row in the records table. That is how Record closes the loop.

### 2.22 MORE, and the frame around every tab

- **Data status** (`tab.datastatus`). Question: which numbers can I not trust this morning? **Keep** as is; receives the laptop, podcast and feed alerts (Owner, 30 Dec decision 7) and the Chain's data problems. The one home of the "data to fix" count.
- **Workspace** (`tab.workspace`). **Keep.** Owner, 20 Dec: "I built so much I'm overwhelmed by data": a Morning walk and a first-to-last morning page. Review: Event day and Morning walk are "the closest thing to a desk page" but live under More (rv10). Make both reachable from Today (a button, not a move).
- **Media**, **Info map** (`tab.media`, `tab.infomap`). **Keep**; Info map marked reference. Receives News' sending settings.
- **Morning walk** (`widget.morningwalk`). **Keep**; its eight steps follow the spine in section 1, and it gains a closing step (your three lines, today's releases, room left, any call; rv02).
- **Two tapes, clocks, risk chip, command line, time machine, layout and panels buttons, Ask the desk**. **Keep.** Owner, 24 Nov: two tapes; 21 Dec: the tab bar stays visible, Ask the desk is a docked panel. Review: the New York clock is cut off at most widths; red or green arrows on a 0.00% move; the news tape was 15 hours behind the wire (rv02).
- **World stress strip and money globe**: see 2.1. On every tab the strip stays one line (Owner, 24 Nov).
- **Retired list** (Access page): nothing in this map is retired. Every fold, move and merge above is added to the list with its date, reason and the request it came from (Owner, 30 Dec).

---

## 3. The same quantity in more than one place, and the one home each should have

Owner, 22 Dec: "I don't want the same site showing contradictory info." Each row is something a reviewer saw with two values or two meanings on 30 Dec.
"Home" is the one panel (and the one dataset behind it) every other panel should read and link to.

| Quantity | What the reviews saw | One home |
|---|---|---|
| Size of a normal day | EUR/USD 0.47% on Pair, 0.55% in Deep dive > Global Read; NQ 2.34% against 1.63% (rv04). S&P 1.92%, 1.44% and ±1.23% on one Macro page (rv07). | The QLIKE per-line lines' median day (Owner, 30 Dec), shown on Pair > Morning sheet; a market the QLIKE ladder does not cover is named, not filled. |
| Today's forecast lines | Pair chart drew 29 Dec lines undated, Chart a 30 Dec stand-in (rv04); Assets cards showed yesterday's ladder as "today's" until the morning run (rv03). | The same QLIKE lines, set at midnight and held all day (decision 2), dated on every tag. |
| Range used | Agrees where it reads the core; NQ 22% on Pair and about 32% in Deep dive because of the two day sizes (rv04). | Core range-used (Owner, 22 Dec: "today's high minus low over the forecast's fitted median day"). |
| What options price for the day | Nasdaq ±0.89% on Calendar, ±1.32% on Workspace; EUR/USD vol 6.17 and 6.45 (rv10). | Calendar > Event implied moves, tenor and source named; never mixed with the forecast day. |
| Is there a call? | "1 of 51 markets carry a call this morning" beside five panels saying none (rv01, rv02, rv10). | The bias system's live count (Record > Calls > Today's book); Today reads it. |
| Strongest and weakest currency | Map title "CAD weakest" beside tile 6 "no clear laggard" (rv01); globe +2.4x against the line above it +2.6x (tC); the desk says USD, price says JPY, with no word on which to use (tA, tB, tC). | Currencies > strength board (since 00:00 London). The desk's ranking is always a separate, labelled column: "the desk's view". |
| What moved most | EUR/JPY (glance, in "u"), Hang Seng (What moved, in z), DAX (Overnight); clocks start at 00:00 and at 22:00 (tA, tB, tC). "3 of 51 past a usual day" against "1" (tC). | Today's one what-moved ranking: since 00:00 London, in share of the median day. World shows the longer list from the same data. |
| The dollar | Chain and Follow-through use a broad index last printed 24 Dec (rv02); Spreads' "Gold / DXY" is gold over that index, not DXY (rv05). | Currencies > The dollar (DXY and the broad index named apart, each dated). |
| Credit | High yield 353bp, -24bp in the regime card; 352bp, -16bp in the strip (rv01, rv02). "Wide, narrowing" and "tight and tightening" for the same 352bp (tB, tC). | Macro > Credit & liquidity > the headline word (Owner, 27 Dec). |
| Growth / regime word for the US | "Below trend", "Stagflation", "reflation", "expansion" (rv06); "Stagflation" beside "Risk-on" unexplained (rv07). | Macro > Economy > the headline word. |
| Risk mood against stress | "RISK-ON" in the header directly above "WATCH · RED: DOLLAR FUNDING" (tA, tB). Two different measures that read as one. | Risk word: the core risk state (Owner, 3 Dec: neutral inside ±0.3). Stress: the strip. Each names the other in one line. |
| Offshore dollar funding | "DEAR" on Credit & liquidity, "neutral" and "quiet" on the state row and the plumbing table (rv07). | Macro > Credit & liquidity > The plumbing read. |
| VIX, SKEW, MOVE | VIX 15.6 (29 Dec) and 15.43 (28 Dec) on one page; SKEW 149.95 and 153.7 (rv07, rv10). | Macro > Markets & FX > The fear complex, last finished close, dated. |
| S&P 500 over 20 sessions | +0.7%, +0.4%, +1.5%, +1.7% (rv01, rv02). | World > World monitor. |
| 2-year gaps | EUR gap over 20 days -11.0bp and -18.7bp (rv04, rv06); the map dates the same gap 28 Dec where Rates overnight says 29 Dec (rv01). | Rates > Curve & yields > Global yields. |
| What is priced for a central bank | Fed "90%" where the right base gives about 84% (rv08); RBA 12-month -46bp and -47bp; RBA next meeting -2bp and -3bp. | Rates > Meeting by meeting, all eight banks. |
| US 10-year move this month | "+14bp over 20 sessions" against "+1bp, barely moved over 28 days" (rv08). | Rates > The US curve today, one window. |
| Surprise size of a print | EUR consumer confidence +4.0 and +3.0; UK GDP -1.3 and -1.2 (rv06); Australian unemployment +0.67 and -0.7 (rv10). | The core's surprise score (Owner, 30 Dec), shown on Calendar and read by Currencies and Economy. The bias rule and the Telegram line keep their own scale, as he decided. |
| What is due next | "Next, 9 days ahead: none" on Currencies; "nothing left this week" on the Chain; "1 release in seven days" on Economy, while the calendar holds FOMC minutes, ISM, Swiss CPI and payrolls (rv02, rv06). | Calendar > the grid (core event calendar). |
| What a release usually does | FOMC Minutes sized from Fed decision days in three places (rv10). | Calendar > the row fold. |
| Core inflation by country | UK core CPI 3.0% on Insight > Economies, 2.8% official (rv05). | Macro > Economy (official prints; an OECD figure is labelled as one). |
| Option levels | "Put wall" at two prices, "largest gamma strike" at two, the flip at two, the gamma centre at two, days to expiry differing by one; a finished expiry still feeding half the tab (rv09). | Options > the market bar: one headline wall, flip and strike (Owner, 29 Dec: the headline wall is the largest strike on its side), others named by expiry. |
| Speculator positioning | COT age "8 days" and "9D OLD" (rv09); "no single dollar book" against "net long, 82nd percentile" (rv06). | Options > Positioning > COT (Owner, 3 Dec: one scale). |
| Correlations | "Of 91 pairs" on Correlations and on Insight with different market lists and windows (rv05). | Markets > Correlations > Matrix. |
| How many risk flags are on | "0 of 5... 1 more not counted", "0 of 5 on (1 of 6 could not be read)", a third wording (tB, tC). | Insight > Risk flags, one sentence used everywhere. |
| How much data is broken | "3 to fix" then "15 to fix" three minutes later (tC); "8" then "4" after a restart (rv10). | More > Data status. |
| How well a rule is tested | VIX curve inversion VALIDATED in one chip, PLAUSIBLE in another (rv07); "Held up" on cards saying "validated in sample" (rv05). | The Evidence Book's verdict word, one chip wording, linked to Record. |

## 4. Missing for the morning decision, from data the site already holds (nothing paid, nothing that needs a new test)

Each of these is a new arrangement of numbers already stored, named by at least one reviewer. None is a signal.

1. **Strength over more than today.** Today / one day / one week per currency, and whether the desk's view agrees with price (tA, tB, tC). Approved change 1.
2. **Room left, in pips.** Per pair: today's band from the lines, how much is left, the next line not yet traded on each side (rv01, rv03, tC).
3. **One line per pair that joins what is already on the page.** Gap, room left, crowding, next release (tA, tB, tC). Approved change 2: a description, never labelled a tested signal.
4. **What repriced.** Per central bank: 1 day, 1 week, 4 weeks, with the currency's own move beside it (rv08).
5. **A 14-day forward list per currency**, from the calendar, with the usual move on the home pair (rv06, rv10).
6. **One chart per currency**: its basket line with the 2-year gap, one year (rv06); and the same per pair on Pair (rv01, rv04).
7. **"Since yesterday" on each tile**: the risk score, the priced path, the gap, crowding (rv01, rv06, rv07).
8. **One size-of-day table**: median day, the 75% line, used so far, per market (rv07).
9. **This week as five columns**: releases, meetings, auctions, expiries (rv01).
10. **"Is it on today?" beside each validated rule** already in the Evidence Book: yes or no, since when (rv05). Shows the rule's present state only.
11. **One joined positioning line per market**: funds, retail, options skew (rv09).
12. **"While you were away"**: the overnight log of moves, prints and stories on Today (rv02, rv10).
13. **A closing step for the Morning walk**: your three lines, today's releases, room left, any call (rv02).
14. **One records table** for the whole site (rv10).

Named by reviewers but left out here because they need money or a new feed: live gilt, JGB and Bund 2-year futures, live index options, exchange data for Asian indices (all "a few pounds a month", PAID LATER under the 29 Dec rule).

## 5. Build order (eight steps, one tab each, a before and after for each)

| # | Step | What changes on screen | Touches a panel the owner asked for? |
|---|---|---|---|
| 1 | **Today** (2.1 to 2.3) | The approved five changes, plus the hand-offs: chip opens Currencies, row opens Pair. Stress strip and globe below the answer; fold bars at the foot. | Yes: Morning sheet (30 Dec), At a glance (30 Dec decision 3), Bigger-day signals (23 Dec), the wire (5 Nov, 29 Dec), stress strip (24 Nov), desk alerts (4 Nov). All already approved this morning. |
| 2 | **Pair** (2.8, 2.9) | Pair becomes the first pill of Markets and ends its first screen in one line; one chart and one set of dated QLIKE lines shared with Chart; Levels list merged into the Morning sheet; Level engine arrives. | Yes: forecast lines (26 Nov, 30 Dec), Chart tab (17 Dec), the call and plan fold (29 Nov), one selector per tab (10 Nov). |
| 3 | **Currencies** (2.7) | Opens on "Each currency in one line" with links out; analyst-vs-price arrives; next-release read from the calendar; one surprise score; cards cut to a sentence. | Yes: currency map (29 Dec, stays folded), surprise score (30 Dec), strength "today" (3 Dec). |
| 4 | **Rates** (2.12, 2.13) | "What repriced" in the summary row; duplicate pricing views merged; statements board folded; "what the 10-year is made of" grouped; bar order puts Rates before Macro. | Yes: real yields beside the curve (28 Nov), Taylor rule (29 Dec), the eight tabs (27 Dec: order only). |
| 5 | **Calendar & News** (2.17, 2.18) | Calendar opens on today with the hidden count and the usual move; surprises and release reactions merged in; News opens on Top stories. | Yes: news arrows (29 Dec, stays as decided), release slots (10 Dec, untouched). |
| 6 | **Macro** (2.14 to 2.16) | Economy opens on the eight economies; Credit on the headline word and spreads; Markets & FX on the state of the market and the range edges, with "Did the range lines hold?" brought up. | Yes: the headline words (27 Dec), signal or noise (26 Dec), liquidity gate (12 Dec). |
| 7 | **Options & Positioning** (2.19, 2.20) | The day ahead joins the chart and The read on the first screen; reference cards folded; one joined positioning line per market. | Yes: every Options card (18 to 22 Dec), gamma chart first (17 Dec, kept), Level orders (30 Dec, kept), OI Replay markers (27 and 30 Dec, kept). |
| 8 | **Record** (2.21) and the moved-panel list | One records table; empty call panels fold to one line; the studies that left other tabs land here; the Access page list shows every move in this map. | Yes: calls under Record (27 Dec), This week and The day's shape (30 Dec decision 6), the retired page (30 Dec). |

Not in the eight, and not needed for the morning walk: the inside of Monitor, Assets, World, Correlations, Insight, Deep dive, River, Changed, Chain, Workspace and Replay.
Their moves ride with the step that receives the panel (for example Economies leaves Insight in step 6); their own folds can follow.
The faults in section 3 that are wrong numbers, not layout (the Fed base, FOMC Minutes history, the finished expiry on Options, the frozen call count), belong on the numbered issues list (`plans/DESK_TERMINAL_ISSUES.md`) and are fixed with the step whose tab shows them.

## 6. Where this map conflicts with, or changes, a row in OWNER_DECISIONS.md

Nothing in the map deletes a panel, shows a trade instruction to the desk login, needs paid data, flattens the terminal's look into plain tables (merged panels keep their cards and charts), or says which way for anything untested.
These proposals do change or touch a written row. Each needs your yes or no.

| # | Your row (date, words) | This map proposes | Kind |
|---|---|---|---|
| 1 | 27 Dec, site review: "Eight tabs ('Yes, build both parts'): Chain and Trader's read under Today, Correlations and Insight under Markets, calls in their own section reached from Record." | The same eight tabs and the same grouping, in a different ORDER along the bar: Today, Currencies, Markets, Rates, Macro, Calendar & News, Options, Record, More (today: Today, Markets, Currencies, Macro, Rates, Options, Calendar & News, Record, More). And inside Markets, Pair as the first pill in place of Assets. | Changes order only |
| 2 | 27 Dec, same row (built as three sections on the Overview: Today, Currencies, Risk & markets). | The Overview's own "Currencies" section empties: two pointers merge into the pairs table and "Analyst read vs price read" moves to the Currencies tab. Its pill then disappears. | Changes |
| 3 | 27 Dec, same row: "Correlations and Insight under Markets". | Insight stays under Markets, but four of its boards leave it: Level engine to Pair, World economies to Macro > Economy, Bank credit to Macro > Credit, Evidence week to Record. | Changes what is inside |
| 4 | 30 Dec, layout decision 3: "Today: At a glance first, then the Morning sheet." | Your later row the same day ("one pairs table in place of the strength panel and the Morning sheet board"; "stress strip and globe below the answer") already replaced this. The map follows the later row: pairs table first, glance second. | Already changed by you; listed so it is not re-read as a conflict |
| 5 | 30 Dec (this morning's fold list): Overnight moves "folded". | Unfolded as one thin row inside the what-moved ranking. | Changes a fold made today |
| 6 | 18 to 22 Dec, Options tab panels: "The read (18 Dec), day ahead, dealers, levels, export (20 Dec)" in their sections. | The day ahead moves from "Path & time" to "The read"; Zones near price is drawn inside the live chart; Option walls arrives from Macro. | Changes placement |
| 7 | 17 Dec: "On Options the live gamma chart stays first inside The read." | Kept. A reviewer asked for The read above the chart; the map does not propose it. | No conflict (a review suggestion declined) |
| 8 | 30 Dec: "Level orders stays on Options, folded." | Kept. A reviewer (rv09) asked to move it to Record; the map does not propose it. | No conflict (a review suggestion declined) |
| 9 | 10 Nov: "One market selector per tab ('I was looking at something which I thought was gold')." | A pair pressed on Today or Currencies sets the market on Pair, Chart, Calendar's filter and Options. Each tab still has one selector; the risk is the reverse of your complaint (a tab changing market without you choosing it there), so the header chip must say which market is linked. | Touches; needs your yes |
| 10 | 24 Nov: "The World stress box folds to one line." | Kept at one line; on Today it sits below the pairs table (your approved change 4). The money globe fold comes off most tabs and opens from Today's foot, Rates and More. | Touches (globe placement is not in the file) |
| 11 | 20 Dec: "a Morning walk and a first-to-last morning page in Workspace." | Both stay where they are; a button on Today opens them, and the walk's eight steps are re-ordered to the spine in section 1. | Changes the walk's order |
| 12 | 6 Dec, surprise z: "readers keep their own scale", CHANGED by 30 Dec: "one surprise score on display (the core's)". | Follows the 30 Dec row on Currencies, Economy and Calendar. | No conflict; listed because the older row is still in the file |

No other row is changed. In particular: the QLIKE per-line lines are the only forecast lines and the only size of day; Asia stays 00:00 to 06:00 London; the Asset Bias link stays in the tab bar (23 Dec); bot trade markers stay off by default; the calls stay under Record marked experimental; nothing is retired.

---

### What this draft rests on, and what it does not

- Read in full: the ten reviewers' summaries, the three Today summaries, the five tab-structure files, the folded-panels list, every surface's label and note in the registry, and all of `plans/OWNER_DECISIONS.md`.
- Read in part: the reviewers' panel-by-panel records (every heading, so every panel on screen is placed; the body of seven records). A panel marked "not criticised" was checked against the summaries only.
- Not placed one by one: the eleven map layers, the ticker segments and the small preview buttons (export, density, layout editor, replay buttons). They stay as they are.
- Review quotes are what one reviewer saw before 04:00 on 30 Dec (rv01 to rv10) or at 09:20 (tA to tC). Some faults may already be fixed.

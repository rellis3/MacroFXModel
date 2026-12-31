# Desk Terminal: the issue list

Every issue from the full review of 2026-12-29 (every tab, 476 panel records), one row each. Owner, 2026-12-29: "list out all
the issues and lets smash them one by one" (`plans/OWNER_DECISIONS.md`). Status is OPEN until a fix is live and seen working;
then FIXED with the commit, LABELLED (two definitions now named apart), BUILT, MOVED, PAID LATER or NOT A FAULT with the reason.

Kinds: WRONG (false number or statement), CONTRADICTION (one quantity, two answers), STALE (old data not marked), MISLEADING,
BROKEN (does not load, draw or respond), WORDING (code names, cut text), LAYOUT, MISSING (should exist), MOVE (belongs
elsewhere), CHECK (needs a source check, or a part the review did not reach).

Sections: A = Today and the page chrome (fr01, fr02; the first fix wave's checklist, 99 rows), B = Markets,
Currencies, Economy (fr03 to fr06), C = Macro, Rates, Options, Calendar, News, Record, More (fr07 to fr10). Rows 1,772 in B and C.

# Issues list A: Today and the page chrome (fr01, fr02; fixed in wave 1, 2026-12-29)

| ID | Where | Issue | Kind | Data | Status |
|---|---|---|---|---|---|
| A-001 | Today > Overview | What moved and why: /api/moved-why ranks 46 markets, omits platinum, palladium, natural gas (and others the live layer reads); "Nothing unusual" is false. | WRONG | - | FIXED |
| A-002 | Today > Overview | What moved: "today" starts 22:00 UTC the day before vs glance 00:00 London, not told apart; "118% of the move" share above 100%. | LAYOUT | - | LABELLED |
| A-003 | Today > Overview | What moved: a headline offered as cause when it came after the biggest part of the move. | WRONG | - | FIXED |
| A-004 | Today > Overview | What moved: machine sentence "Something would seem to fit this move 19% of the time with as many items at random times". | CONTRADICTION | - | FIXED |
| A-005 | Today > Overview | Map Today (live) overlay prints strength in "u"; everywhere else "x". | MISLEADING | - | FIXED |
| A-006 | Today > Overview | Map Today (live) overlay: map not coloured though the legend describes colours. | WRONG | - | FIXED |
| A-007 | Today > Overview | Map Priced path overlay "No futures pull yet" while the page prints priced paths. | BROKEN | - | FIXED |
| A-008 | Today > Overview | Fed policy rate "4.125%" on Rates overnight vs "4.00-4.25%" on the map (site form = target range). | CONTRADICTION | - | FIXED |
| A-009 | Today > Overview | Bank tone overlay "8 of 9 banks have a current read" (7 listed + 1 missing); code name "Evidence Book cb-tone-direction, NULL". | WRONG | - | FIXED |
| A-010 | Today > Overview | Rates overnight: "the three largest:" followed by one item, and that item "unchanged". | WRONG | - | FIXED |
| A-011 | Today > Overview | Rates overnight: title "overnight / as of 29 Dec" while newest yield is 28 Dec (check how it is labelled). | STALE | - | LABELLED |
| A-012 | Today > Overview | Desk alerts say "2-year yields withheld by its quality check" while Rates overnight shows them. | CONTRADICTION | - | LABELLED |
| A-013 | Today > Overview | Calls against the tape: "next high-impact release: none in 48h" with FOMC minutes 33h away. | BROKEN | - | FIXED |
| A-014 | Today > Overview | Silver card: fixed 06:52 text ("about 4% higher", "range well below normal") beside live numbers, not dated at the sentence. | CONTRADICTION | - | LABELLED |
| A-015 | Today > Overview | Regime card: flip bullets "320bp improvement", "bitcoin already below $48,000" undated beside live. | STALE | - | LABELLED |
| A-016 | Today > Overview | Two risk scores (R +1.00 core, +0.50 global read) not told apart. | CONTRADICTION | - | LABELLED |
| A-017 | Today > Overview | Desk's record card: record of a paper side no longer on the cards, shown under the bias call; "no measured skill yet" only in hover. | LAYOUT | - | LABELLED |
| A-018 | Today > Overview | "USD strongest; EUR, CHF and AUD tie as weakest" printed 4 times unlabelled as the desk's read (map bar, map title, glance, Currencies). | CONTRADICTION | - | LABELLED |
| A-019 | Today > Overview | SOURCE CHECK: Risk-on on 28 Dec closes (VIX 15.4). | CHECK | - | CHECKED |
| A-020 | Today > Overview | 2Y gap and 10Y overlays: stale yields undated under "yields checked 1h ago"; US row empty sparkline; NZD/CHF absent without a word. | STALE | - | FIXED |
| A-021 | Today > Overview | SOURCE CHECK: China exports y/y 28.6%. | CHECK | - | CHECKED |
| A-022 | Today > Overview | Glance tile 2 (What mood) lands on Risk & markets, which lacks the regime card. | LAYOUT | - | LABELLED |
| A-023 | Today > Overview | Glance tiles 1 and 5 open the same place. | LAYOUT | - | FIXED |
| A-024 | Today > Overview | Glance tile 7 quotes CFTC, lands with Retail crowd first. | LAYOUT | - | FIXED |
| A-025 | Today > Overview | Calls section: Overview pills replaced by Record pills, no way back to Today named. | BROKEN | - | FIXED |
| A-026 | Today > Overview | Code names / machine text: "risk-flags has 0 of 5 flags on"; hovers "(global_market/risk-flags)", "(credit_funding/funding-read)"; hover "boePath"; "Evidence Book: vix-inversion"; "1 units across 1 call"; "-2.6 card-sigma"; "clears edge"; "Downlaod" typo; hover floats "17.863680000000002"; "The reason is not on the page: the server keeps a failed write's reason only until its next restart" (x2). | WORDING | - | FIXED |
| A-027 | Today > Overview | Clipped / visuals: RBNZ label cut by the legend; map title overdrawn by land; regime evidence chips cut with "..."; no date axis on Risk flags timeline; Silver chart no axis or labels. | LAYOUT | - | FIXED |
| A-028 | Today > Overview | World stress tiles: no dates (HY is a 24 Dec print); red chip does not say which three funding flags. | STALE | - | FIXED |
| A-029 | Today > Overview | Glance tile 1 hover quotes example figures that are not today's. | MISLEADING | - | FIXED |
| A-030 | Today > Overview | Releases ahead header promises "size from the release study", none shown. | MISLEADING | - | FIXED |
| A-031 | Today > Overview | Wire: no day divider on yesterday's items; "mentions" cards still print implied arrows and a with/against score. | MISLEADING | - | FIXED |
| A-032 | Today > Overview | Day against the call: the size only in the hover. | MISLEADING | - | FIXED |
| A-033 | Today > Overview | Daily stress flags: title "closes of 28 Dec" while HY leg is 24 Dec; CALM / WATCH / Risk-on three words unexplained on face. | STALE | - | FIXED |
| A-034 | Today > Overview | EM economies card: spread "94%" needs the word wide. | MISLEADING | - | FIXED |
| A-035 | Today > Overview | Book intelligence: "long USD 1" for a short-silver lean. | MISLEADING | - | LABELLED |
| A-036 | Today > Overview | Macro composite overlay: no scale, no date. | MISLEADING | - | LATER: does not change the morning read |
| A-037 | Today > Overview | SOURCE CHECK: strength line swing between captures (-1.3x to -1.1x to -1.0x in minutes). | CHECK | - | NOTE: about what the review covered, not a fault |
| A-038 | Today > Overview | overviewSubtabs.js header comment says five sections (four exist). | WORDING | - | FIXED |
| A-039 | Today > Changed | Since you last looked: chosen span button not highlighted; "N smaller changes not listed" cannot be opened; spans in UTC while page is London; button "06:52 London" vs line "06:49 UTC"; "then vs now: -3.2x" wording. | WRONG | - | FIXED |
| A-040 | Today > Changed | Three "weakest currency" answers (rolling day / today / desk read): make each label unmistakable. | CONTRADICTION | - | LABELLED |
| A-041 | Today > Changed | What changed: chain rows carry no window; "quiet again" under "no longer broken"; chip colour and bar unexplained. | WRONG | - | LABELLED |
| A-042 | Today > Changed | Currency read prev -> now: never says "unchanged"; no numbers printed. | WORDING | - | FIXED |
| A-043 | Today > Changed | World stress now: tiles undated (same source as 28); credit "WATCH wide vs 1 year" vs Global read "easing" (level vs change not said). | CONTRADICTION | - | LABELLED |
| A-044 | Today > Changed | Thesis card: "P50 ok 08:00" counts a touch of either side; code name "prereg amendment A15". | MISLEADING | - | FIXED |
| A-045 | Today > Changed | Paper trades error: "login required (owner data). A script can send the service token: Authorization: Bearer <API_SERVICE_TOKEN>" shown to a reader; fold name "Levels & trade plan". | BROKEN | - | FIXED |
| A-046 | Today > Chain | Chain 5D: 22 of 32 chips "no data", headline "1 of 1 testable link holding - 34 quiet". | BROKEN | - | FIXED |
| A-047 | Today > Chain | Chain 1D: dollar chip is the 24 Dec print, unmarked on the chip, beside 28 Dec moves; holding link judged on stale dates. | STALE | - | FIXED |
| A-048 | Today > Chain | Chain 20D: 2-year +16bp / +11bp / +24bp; Nasdaq +4.7% / +6.9%; VIX -8.3 / -12.0; real yield +8 / +14. | CONTRADICTION | - | LABELLED |
| A-049 | Today > Chain | Chain 20D link count (1 of 16, 15 holding, 19 quiet) vs Macro > Markets & FX (1 of 15, 14, 20). | CONTRADICTION | - | FIXED |
| A-050 | Today > Chain | Chain 1D Fed strip: "Measured over 1 calendar day (2026-12-27 -> 2026-12-29)". | WORDING | - | FIXED |
| A-051 | Today > Chain | Global read: "Any 2Y spread /z/ >= 2 (largest now 2.30) -> a tested directional input switches on" vs validated 2.75 and "No tested directional view is active". | WRONG | - | FIXED |
| A-052 | Today > Chain | Global read Context fold: undated old text (VIX at 28, CPI tomorrow, rates falling, growth scare); "3th percentile"; "policy 4.14%". | STALE | - | FIXED |
| A-053 | Today > Chain | Quiet-links fold: bold figure is not the figure tested (Gold -1.2% "inside its floor +-0.45%"); USD/JPY "inside its floor" vs "+2.2x its band" on Trader's read. | WRONG | - | FIXED |
| A-054 | Today > Chain | Chain read age "40d/42d/49d" by window; Day read says "49 days" whatever window. | STALE | - | LABELLED |
| A-055 | Today > Chain | Global read: risk score +0.50 scale not printed; equity leg names no index; "Slow: macro quadrant 60%" unexplained; "2.8 moves priced" no horizon; 2Y spread z no sign convention; "VR4h 0.776" code name. | WRONG | - | LABELLED |
| A-056 | Today > Chain | Chain Live: "BROKEN (APPROX.)" chip overlaps row text. | LAYOUT | - | FIXED |
| A-057 | Today > Chain | "Links breaking down ... BREAKING DOWN" red vs Changed "no longer broken" (two measures, not named). | CONTRADICTION | - | LABELLED |
| A-058 | Today > Chain | Data problems fold hovers: "SVC_HMM5M_V2/SVC_HMM1H", "kv:index_book_ibkr_ndx_v1", "(today.html)". | WORDING | - | FIXED |
| A-059 | Today > Chain | Desk watch: "since Sun 27 Dec" for a chain break; NR7 "narrower than 6 of the previous six"; descriptions cut with "..." and cannot be opened. | STALE | - | FIXED |
| A-060 | Today > Chain | Precedent: "167 days" in the sentence, "n=163" on rows. | WRONG | - | FIXED |
| A-061 | Today > Chain | Timeline: line ending "+14" unexplained; "Rates barely moved" for +6bp; 5D strip "-1bp on the week" vs +4bp. | WORDING | - | FIXED |
| A-062 | Today > Chain | Week ahead: "no history stored" while Calendar holds the usual move. | WRONG | - | LABELLED |
| A-063 | Today > Chain | Footnote "the older Today page" with no link. | MISLEADING | - | NOT A FAULT |
| A-064 | Today > Chain | SOURCE CHECK: Global read currencies NZD +1.05% vs USD +1.06% over 20 days. | CHECK | - | CHECKED |
| A-065 | Today > Chain | SOURCE CHECK: Chain Live implied US 10Y +6bp / 30Y +8bp before New York. | CHECK | - | CHECKED |
| A-066 | Today > Chain | Chain tab address is #tab/today. | MISLEADING | - | FIXED |
| A-067 | Today > Trader's read | "This week: NO STORY - Ordinary moves" while the week has "No stock data for this window". | WRONG | - | FIXED |
| A-068 | Today > Trader's read | "This month" tile shows the 5-day checks. | MISLEADING | - | LABELLED |
| A-069 | Today > Trader's read | Crowded and exposed: chip "UNTESTED" vs "Tested here: ... no edge found" vs walk "TESTED - PASSED"; third column no header; "highenet now" overlap. | CONTRADICTION | - | FIXED |
| A-070 | Today > Trader's read | News against price: cannot tell "no clear surprise" from "surprise feed behind". | MISLEADING | - | LABELLED |
| A-071 | Today > Trader's read | Two clocks: values only in hovers (reader cannot quote) [minor]. | MISLEADING | - | FIXED |
| A-072 | Today > Trader's read | Footnote "the How Traders Think page" with no link. | MISLEADING | - | LABELLED |
| A-073 | Today > page chrome | Risk chip: prints equity leg -0.16u while hover says tape "reads mixed at +0.21u"; no scale/date on face; click does nothing. | CONTRADICTION | - | FIXED |
| A-074 | Today > page chrome | Data chip hover: "risk-state: lagging: 3 sessions behind" beside a risk chip dated today; "cb-pricing: stale: 8 sessions behind" while odds show as current. | CONTRADICTION | - | FIXED |
| A-075 | Today > page chrome | Data chip hover written in feed ids ("yield-2y", "RBA F2 FCMYGBAG2D", "surprise-z", "cb-pricing", "macro-series", "econ-levels"). | WORDING | - | FIXED |
| A-076 | Today > page chrome | Morning walk step 5 lands off-screen on "no day forecast". | BROKEN | - | FIXED |
| A-077 | Today > page chrome | Morning walk step 3 lands mid-table with no outline. | BROKEN | - | FIXED |
| A-078 | Today > page chrome | Morning walk: "Your three lines, before you read anyone else's" comes after the desk's view (step 8). | LAYOUT | - | FIXED |
| A-079 | Today > page chrome | Morning walk: "TESTED - PASSED" chip over entries that did not pass. | MISLEADING | - | FIXED |
| A-080 | Today > page chrome | Morning walk step 7 lands on Retail crowd (text is about CFTC); step 8 text points at the regime card's flip line which is not on that screen. | LAYOUT | - | FIXED |
| A-081 | Today > page chrome | Time machine: Overview blank after stepping back ("Loading live prices..."). | BROKEN | - | FIXED |
| A-082 | Today > page chrome | Time machine: "No live prices: the markets are closed and no stored close was found" on a weekday. | BROKEN | - | FIXED |
| A-083 | Today > page chrome | Time machine: "No record of this at Tue 29 Dec" while viewing 28 Dec. | BROKEN | - | FIXED |
| A-084 | Today > page chrome | Time machine: Changed tab shows today's live span in the past view; 06:45 vs 06:52. | BROKEN | - | FIXED |
| A-085 | Today > page chrome | Time machine: data chip switches to "data 134/140 - core ?"; list of 45 dates as a text wall; "Now" names the date-picker button. | LAYOUT | - | FIXED |
| A-086 | Today > page chrome | Command box hidden for 20-54 s after cold load. | BROKEN | - | FIXED |
| A-087 | Today > page chrome | Commands: `vix` lands at tab top, `gamma` at a research panel, `risk` on Insight; `usdmxn` unknown; palette paths use old group names ("Macro > Rates & central banks"). | WORDING | - | FIXED |
| A-088 | Today > page chrome | Ask button under the mic when the time bar is open; clocks collapse to "SYDNEY" with Ask open; Layout box overlaps the time bar. | LAYOUT | - | FIXED |
| A-089 | Today > page chrome | live / book chips, price-tape items and headlines do nothing on click. | BROKEN | - | FIXED |
| A-090 | Today > page chrome | "Linked" chip: one click silently switches linking off. | MISLEADING | - | LABELLED |
| A-091 | Today > page chrome | Panels / Layout cannot reach any card on Chain or Trader's read; three of six on Changed. | BROKEN | - | LATER: does not change the morning read |
| A-092 | Today > page chrome | Layout box names tabs by id ("today", "read"). | WORDING | - | FIXED |
| A-093 | Today > page chrome | Alerts sheet code names: "oh_p75, oh_p90, ol_p75, ol_p90", "muted on Bot Config", "unverified by a code audit", "line-touch-reach". | WORDING | - | FIXED |
| A-094 | Today > page chrome | News tape: headline times carry no day; geopolitical risk undated, "flat" 19 points under yesterday. | STALE | - | FIXED |
| A-095 | Today > page chrome | Theme list cut at the foot of the menu. | LAYOUT | - | FIXED |
| A-096 | Today > page chrome | History: first page has two addresses (#tab/overview on load, #overview/today after Back); six entries written before the first click. | LAYOUT | - | LATER: does not change the morning read |
| A-097 | Today > page chrome | Asset Bias page "LEAN BEARISH" EUR/USD vs terminal "NO CALL" (other page; first-line relation). | CONTRADICTION | - | LATER: does not change the morning read |
| A-098 | Today > page chrome | SOURCE CHECK: past-view stress tiles 28 Dec (Fed liquidity +65.6bn, JPY basis -56.7bp) vs 29 Dec (+26.6bn, -11bp). | CHECK | - | CHECKED |
| A-099 | Today > page chrome | Access page chip "DESK_PASSWORD IS NOT SET" (code name; other page). | WORDING | - | FIXED |

# Issues list B: slices fr03 to fr06 (Desk Terminal review, 2026-12-29)

Source: `fr03` to `fr06` `-panels.md` and `-summary.md`, plus `cross-conflicts.md`. One row per issue the reviewer named. Values are as captured on Tue 29 Dec 2026.
Kinds: WRONG, CONTRADICTION, STALE, MISLEADING, BROKEN, WORDING, LAYOUT, MISSING, MOVE, CHECK. Data: FREE, PAID LATER, or `-`.

## fr03 Markets > Assets, Monitor, World

| ID | Where | Issue | Kind | Data | Status |
|---|---|---|---|---|---|
| B03-001 | Markets > (above the pills) > World stress tiles | Closed, the strip shows only `WORLD STRESS TILES · WATCH · SHOW` and does not say which tile is red (dollar funding). | MISSING | FREE | FIXED |
| B03-002 | Markets > (above the pills) > World stress tiles | `RISK FLAGS 0 OF 5 FLAGS ON` sits beside `DOLLAR FUNDING 3 PLUMBING FLAGS`: two different sets of flags share one word. | MISLEADING | FREE | FIXED |
| B03-003 | Markets > (above the pills) > World stress tiles | The strip says `WATCH` while the header chip says `RISK: RISK-ON R +1.00`; the reason is given only in a hover. | CONTRADICTION | FREE | FIXED |
| B03-004 | Markets > (above the pills) > World stress tiles | Credit is called `wide vs 1 year` while the same tile says it tightened (`-24 in 20d`). | MISLEADING | FREE | FIXED |
| B03-005 | Markets > (above the pills) > World stress tiles | Six of the eight tiles carry no date; only the rate cycle is dated (`as of 2026-12-28`). | MISSING | FREE | FIXED |
| B03-006 | Markets > (above the pills) > World stress tiles | The strip itself is not marked tested or untested (only its evidence link is). | MISSING | FREE | FIXED |
| B03-007 | Markets > (above the pills) > World stress tiles | The strip repeats the stress panels on Today and Macro. | MOVE | - | BUILT already (31 Dec check) |
| B03-008 | Markets > (above the pills) > World stress tiles and Money globe | The strip's and the globe's numbers were not checked against their data routes by the reviewer. | CHECK | - | CHECKED |
| B03-009 | Markets > (above the pills) > The money globe 3D | In the default view the USD and JPY rates are on the far side of the globe, so the two rates wanted first are not visible. | LAYOUT | FREE | FIXED |
| B03-010 | Markets > (above the pills) > The money globe 3D | Rate labels overlap over Europe, so the globe cannot be read in five seconds. | LAYOUT | FREE | LATER: does not change the morning read |
| B03-011 | Markets > (above the pills) > The money globe 3D | A `>20%` tag is shown with no explanation. | WORDING | FREE | FIXED |
| B03-012 | Markets > (above the pills) > The money globe 3D | The G10 policy rates are not pinned in the corner box, so the globe is a showpiece and not a morning answer. | MISSING | FREE | FIXED |
| B03-013 | Markets > (above the pills) > The money globe 3D | Only the Rates / World view was opened; Bank credit, Rate gaps, Who funds America, Dollar stress and the four regions were not reviewed. | CHECK | - | NOT A FAULT 2026-12-31 (all five views and five regions opened with live data: each draws, none broken) |
| B03-014 | Markets > (above the pills) > Stress strip and globe | The rate-cycle count (`21 hiking, 3 cutting of 38`) is printed on both the strip and the globe. | MOVE | - | NOT NEEDED: The globe is folded behind its bar, so the count is seen once; nothing new to learn. |
| B03-015 | Markets > Assets > Gold board link | A link with no figures (`Gold board · ... · open ›`) is the first thing on the tab, above anything about today; it belongs on the Gold card as a chip. | MOVE | FREE | FIXED |
| B03-016 | Markets > Assets > Currency strength line | The leader flickers: `strongest AUD +1.3×` at 09:23, `no clear leader` at 09:33, `strongest AUD +1.4×` at 09:36, `no clear leader` at about 10:15. | MISLEADING | FREE | FIXED |
| B03-017 | Markets > Assets > Currency strength line | The unit `×` is not explained on the face (only in a hover). | WORDING | FREE | FIXED |
| B03-018 | Markets > Assets > Currency strength line | The gap to second place and the second strongest and weakest currencies are not shown. | MISSING | FREE | FIXED |
| B03-019 | Markets > Assets > Currency strength line | The strength line should be the first line of the tab and is not (the Gold board link sits above it). | LAYOUT | FREE | FIXED |
| B03-020 | Markets > Assets strength line, globe, World matrix, Currencies tab | Currency strength is shown in four places on three time windows: the Assets line (since 00:00 London) has AUD strongest while World's matrix (to Monday's close) has USD strongest. | MISLEADING | FREE | LABELLED |
| B03-021 | Markets > Assets > DATA: what is live and what is not (fold) | The fold does not show the time of the next scheduled refresh. | MISSING | FREE | WISH: A next-refresh time is upkeep detail, not market meaning. |
| B03-022 | Markets > Assets > Filters, sort and favourites | The `The call` sort is nearly empty: SILVER, then 40 `FLAT`, then 10 `NO VIEW`. | LAYOUT | - | NOT A FAULT |
| B03-023 | Markets > Assets > Filters, sort and favourites | There is no "has a lean" filter (score beyond ±0.15). | MISSING | FREE | FIXED |
| B03-024 | Markets > Assets > Filters, sort and favourites | There is no "line hit today" filter. | MISSING | FREE | FIXED |
| B03-025 | Markets > Assets > Filters, sort and favourites | The last filter chosen is not remembered. | MISSING | FREE | FIXED |
| B03-026 | Markets > Assets > Asset card grid | The call is `FLAT` or `NO VIEW` on 50 of 51 cards, so a morning reader leaves with size and context but no trade direction. | MISSING | - | NOT NEEDED: Owner decision 30 Dec: the site explains markets and is not a signal system. |
| B03-027 | Markets > Assets > Asset card grid | The two end prices on each card's scale have no label (e.g. EURUSD `1.06173` and `1.07272`): which line, which percentile. | MISSING | FREE | FIXED |
| B03-028 | Markets > Assets > Asset card grid | Platinum's price `1447.3` is beyond the scale's right end `1427.9`; the marker is pinned at the edge. | BROKEN | FREE | FIXED |
| B03-029 | Markets > Assets > Asset card grid | The news line prints an arrow against the tape with no explanation: `USD ↑ → GBPUSD ↓` on a card showing `▲ +0.84u`, the same on AUDUSD and NZDUSD, and `EURUSD ↓↓` on a flat card. | MISLEADING | FREE | FIXED |
| B03-030 | Markets > Assets > Asset card grid | One euro headline (`Euro revisits 21-month low against US Dollar in countdown to FOMC minutes`) is the news on GBPUSD, USDJPY, AUDUSD, NZDUSD, USDCHF, USDNOK, USDSEK and five EUR crosses. | MISLEADING | FREE | FIXED |
| B03-031 | Markets > Assets > Asset card grid (Sugar) | Sugar says `No forecast lines on this card: this run was made Tuesday 06:46 ... The weekday morning run carries them` on a weekday, while the same card prints `range used 32% of the forecast median day`, so a forecast exists. | WRONG | FREE | FIXED |
| B03-032 | Markets > Assets > Asset card grid | `Touched the day's open at 09:32: 21% chance the hour after it is a big one (usual 18%)` is hard to parse, and on quiet cards reads `1% (usual 22%)`. | WORDING | FREE | FIXED |
| B03-033 | Markets > Assets > Asset card grid | Card heights differ (387 to 480 px), leaving dead space in the grid. | LAYOUT | FREE | FIXED |
| B03-034 | Markets > Assets > Asset card grid | Each card carries three faint grey bullet lines that are hard to read. | LAYOUT | FREE | FIXED |
| B03-035 | Markets > Assets cards, Monitor, Today book-against-tape | The same per-market facts (now, range used, call) are shown three times: Assets cards, the Monitor table and Today's book-against-tape. | MOVE | - | NOT NEEDED: The three views serve different tabs; merging them teaches nothing new. |
| B03-036 | Markets > Assets > Asset card grid | The scale has no ticks for the p50 and p75 lines. | MISSING | FREE | FIXED |
| B03-037 | Markets > Assets > Asset card grid | Cards do not show the distance to the next unhit line, in u and in price. | MISSING | FREE | NOT NEEDED: Today's sheet, Monitor and Pair already give the nearest level each side. |
| B03-038 | Markets > Assets > Asset card grid | Cards do not show yesterday's close or the 24h change beside the since-open move, so they do not tie to World and Monitor. | MISSING | FREE | WISH: Useful for tying figures together, but the World monitor already has the close-based move. |
| B03-039 | Markets > Assets > Asset card grid | There is no rule that a card's headline must name that market's own currency first. | MISSING | FREE | FIXED |
| B03-040 | Markets > Assets, Monitor, World | Today's forecast lines (p50/p75/p90 up and down) and yesterday's high, low and close are not listed as prices anywhere in the three tabs. | MISSING | FREE | BUILT already (31 Dec check) |
| B03-041 | Markets > Assets > Asset card grid | Cards carry no context row (2-year rate gap and its 20-day change, COT percentile, retail long %, next release for the market's own currency) and no link to them except `Read full analysis`. | MISSING | FREE | NOT NEEDED: Would make 51 cards longer; Pair holds this context. |
| B03-042 | Markets > Assets > card > "The call" fold | The 0.35 line between flat and a call is only in a hover, so Gold at `-0.33` `FLAT` and Silver at `-0.35` `SHORT` look arbitrary. | MISSING | FREE | FIXED |
| B03-043 | Markets > Assets > card > "The call" fold (Silver) | Silver's `about 4% higher` is from 06:52; from the live price 42.63 it is 2.5%. | STALE | FREE | FIXED |
| B03-044 | Markets > Assets > card > "The call" fold | Option levels have two names (`the options level` on Gold, `the dealer point` on NQ), and neither is the name the Options tab uses. | WORDING | FREE | FIXED |
| B03-045 | Markets > Assets > card > "The call" fold | The `EVIDENCE FOR` chip (gold) against `EVIDENCE AGAINST` (EURUSD, silver) has no explanation. | WORDING | FREE | FIXED |
| B03-046 | Markets > Assets > card > "The call" fold (Platinum) | Platinum, `+4.68%` on the day with a bearish lean, carries no `DAY AGAINST` chip although it is the most contradicted lean on the page. | MISSING | FREE | FIXED |
| B03-047 | Markets > Assets > card > "The call" fold | The fold is six text lines in three shades of grey. | LAYOUT | FREE | LATER: does not change the morning read |
| B03-048 | Markets > Assets > card > "The call" fold | The `Analyse` button appears only on the one card with a call. | LAYOUT | - | NOT A FAULT |
| B03-049 | Markets > Assets call fold, Monitor, World What moved | The same call is repeated on Monitor and in World's "What moved". | MOVE | - | NOT NEEDED: Repeating or trimming the call adds no understanding. |
| B03-050 | Markets > Assets > card > "The call" fold | The hit record of this market's past calls is not shown beside the call, so `untested lean` has no number next to it. | MISSING | FREE | WISH: Needs a per-market record of past calls, which is still too short to read. |
| B03-051 | Markets > Assets > card > "The call" fold | The "The call" folds of 42 cards were not opened by the reviewer. | CHECK | - | NOT A FAULT 2026-12-31 (35 of 51 folds opened, every group: no broken text; the 16 crosses not opened use the same card) |
| B03-052 | Markets > Assets > Options pointer card | A full-width card holds one sentence (`Skew, dealer gamma ... are on the Options tab.`); merge it into the section header below. | MOVE | FREE | WISH: Tidying only; the pointer card is still at desk-terminal.html:1572. |
| B03-053 | Markets > Assets > Options pointer card | The pointer shows no live chips (VIX, gold gamma sign, NQ gamma sign) linking to the Options tab. | MISSING | FREE | WISH: Live chips on a pointer card are a nicety; the Options tab leads with them. |
| B03-054 | Markets > Assets > Implied vol against the forecast | Two paragraphs of prose come before the dials; the sentence should be three count chips plus the record. | LAYOUT | FREE | FIXED |
| B03-055 | Markets > Assets > Implied vol against the forecast | The block should sit directly under the cards' filter as the size read of the day. | MOVE | FREE | BUILT already (31 Dec check) |
| B03-056 | Markets > Assets > Implied vol against the forecast | The per-market verdict (`lines likely too tight`) is not on each asset card. | MISSING | FREE | WISH: The verdict is in the block just under the cards. |
| B03-057 | Markets > Assets > Implied vol against the forecast | Only 9 of 51 markets have an implied number; SPX (VIX) and oil (OVX) are missing though free from CBOE. | MISSING | FREE | WISH: Needs new implied-vol inputs for more markets. |
| B03-058 | Markets > Assets > Implied vol against the forecast | FX crosses, silver and index options have no implied number; this needs a paid feed or IBKR option chains (a few pounds a month). | MISSING | PAID LATER | PAID LATER |
| B03-059 | Markets > Assets > Vol clock dials | `event ×0.93` is printed on a day whose hover says the event is `none`. | MISLEADING | FREE | FIXED |
| B03-060 | Markets > Assets > Vol clock dials | USDJPY shows `IV 6%` beside other tiles at two decimals (`5.92%`). | WORDING | FREE | FIXED |
| B03-061 | Markets > Assets > Vol clock dials | AUDUSD and USDCHF both show IV `7.38%` (the route says the same): coincidence or a copy. | CHECK | FREE | NOT A FAULT |
| B03-062 | Markets > Assets > Vol clock dials | The tags `CONTINUE`, `EXHAUST`, `FAIR` are code words beside the plain `lines likely too tight`. | WORDING | FREE | FIXED |
| B03-063 | Markets > Assets > Vol clock dials | The dial says `10h into the London day` at 09:37. | WRONG | FREE | FIXED |
| B03-064 | Markets > Assets > Vol clock dials | The p50/p75/p90 marks on the dials are tiny. | LAYOUT | FREE | FIXED |
| B03-065 | Markets > Assets > Vol clock dials | The right half of the second row of dials is empty. | LAYOUT | FREE | FIXED |
| B03-066 | Markets > Assets dials, vol table, Monitor | The IV ÷ σ ratio is shown three times: the dials, the vol table and Monitor's column. | MOVE | - | NOT NEEDED: Same ratio in three views; removing one adds no understanding. |
| B03-067 | Markets > Assets > Vol clock dials | The dials do not say what the ratio means in price (e.g. "options price ±0.37%, lines assume ±0.31%"). | MISSING | FREE | FIXED |
| B03-068 | Markets > Assets > Replay overlay | The `Mon 28 Dec London session` starts `Sun 27 Dec 23:15` and runs 100 steps of 15 minutes (25 hours) to `Tue 29 Dec 00:00`. | WRONG | FREE | FIXED |
| B03-069 | Markets > Assets > Replay overlay | The legend line is cut at the right edge (`London time · si`). | LAYOUT | FREE | FIXED |
| B03-070 | Markets > Assets > Replay overlay | The gauge labels are cut at the left (`from open`). | LAYOUT | FREE | FIXED |
| B03-071 | Markets > Assets > Replay overlay | The last axis label is cut off. | LAYOUT | FREE | FIXED |
| B03-072 | Markets > Assets > Replay overlay | Only the first step was seen; the replay was not played by the reviewer. | CHECK | - | CHECKED |
| B03-073 | Markets > Assets > Range used definition note | The note is an 80-word grey paragraph; it should fold behind an "i" on the dials. | LAYOUT | FREE | FIXED |
| B03-074 | Markets > Assets > Range used definition note | The calibration figure (`median exceeded on 52%`) is not shown as a small chip beside "range used" where it appears. | MISSING | FREE | FIXED |
| B03-075 | Markets > Assets > Every market the vol intelligence covers | BTCUSD is class `commodity` in this table and `CRYPTO` on its card. | CONTRADICTION | FREE | FIXED |
| B03-076 | Markets > Assets > Every market the vol intelligence covers | The column `IV - realised` is, by its own hover, implied over realised in % of realised: a ratio, not a difference. | WORDING | FREE | FIXED |
| B03-077 | Markets > Assets > Every market the vol intelligence covers | `IV - realised` is filled for 2 of 51 rows; the option columns are 82% empty. | MISSING | PAID LATER | PAID LATER |
| B03-078 | Markets > Assets > Every market the vol intelligence covers | `Vol of vol` reads `Stable` on 50 of 51 rows, so the column says nothing. | LAYOUT | FREE | LABELLED |
| B03-079 | Markets > Assets > Every market the vol intelligence covers | SPX500 and US30 have an `IV curve` number but no `IV ÷ σ`. | MISSING | FREE | WISH: Needs an implied-against-forecast match for two more indices. |
| B03-080 | Markets > Assets > Every market the vol intelligence covers | The `IV curve` number has no unit or label (e.g. `inverted 7.9`). | WORDING | FREE | FIXED |
| B03-081 | Markets > Assets > Every market the vol intelligence covers | The table is 2,057 px tall with three columns mostly dashes; fold to the top 12 with "show all" and group rows with no option data. | LAYOUT | FREE | FIXED |
| B03-082 | Markets > Assets > Every market the vol intelligence covers | The realised-vol percentile belongs on each asset card. | MOVE | FREE | WISH: One more figure on every card; it is in the vol table. |
| B03-083 | Markets > Assets > Every market the vol intelligence covers | The table lacks today's range in % and a usual (ATR-style) range for sizing. | MISSING | FREE | WISH: Extra sizing columns can wait. |
| B03-084 | Markets > Assets > The Daily Read's forward record | The chart has no axis numbers; only `25% design` is labelled, and the dots' values (31.3%, 28.8%, 13.0%) and intervals are not printed. | MISSING | FREE | FIXED |
| B03-085 | Markets > Assets > The Daily Read's forward record | The "about right" dot sits above its diamond (28.8% against 22.3% implied) and the text never mentions it. | MISSING | FREE | FIXED |
| B03-086 | Markets > Assets > The Daily Read's forward record | The record sits under the long table; it should be directly under the dials. | LAYOUT | FREE | FIXED |
| B03-087 | Markets > Assets > Evidence Book stamp | The four `VALIDATED` chips are cut off with `…` (`Options-implied vol forecasts the coming…`) and say nothing until hovered. | WORDING | FREE | FIXED |
| B03-088 | Markets > Assets > When markets move (hour heatmap) | The heading says `share of the day's range in each London hour`; the footnote says `mean hourly high-to-low (% of the open)`: two definitions on one panel. | CONTRADICTION | FREE | FIXED |
| B03-089 | Markets > Assets > When markets move (hour heatmap) | There is no colour scale and no numbers on the cells. | MISSING | FREE | FIXED |
| B03-090 | Markets > Assets > When markets move (hour heatmap) | The 22:00 cells are near-black for WTI, NQ and GOLD (the daily break) with no explanation. | MISSING | FREE | FIXED |
| B03-091 | Markets > Assets > When markets move (hour heatmap) | There is no "now" column marker and the share is not printed in the outlined busiest cells. | MISSING | FREE | FIXED |
| B03-092 | Markets > Assets > When markets move (hour heatmap) | Only 8 markets are shown; all 51 should be available behind the filter. | MISSING | FREE | WISH: More markets in the hour map needs more data in the payload. |
| B03-093 | Markets > Assets > When markets move (hour heatmap) | The per-market heatmap would serve better on the Pair page as well. | MOVE | FREE | BUILT already (31 Dec check) |
| B03-094 | Markets > Assets > Memory in prices (fold) | The fold closes by itself about 44 seconds after opening (the live refresh redraws it). | BROKEN | FREE | FIXED |
| B03-095 | Markets > Assets > Memory in prices (fold) | A null result is shown as 44 identical `NO MEMORY` rows, 2,756 px tall. | LAYOUT | FREE | FIXED |
| B03-096 | Markets > Assets > Memory in prices (fold) | It is reference material: move it to Insight / Record and leave the one-line summary here. | MOVE | FREE | NOT NEEDED: Already a closed one-line fold under Background. |
| B03-097 | Markets > Assets > Who leads whom (fold) | Twelve failed rows carry a `NEAR MISS` chip, which invites reading them as almost-signals. | MISLEADING | FREE | FIXED |
| B03-098 | Markets > Assets > Who leads whom (fold) | The fold closes by itself on refresh (four tries were needed to capture it). | BROKEN | FREE | FIXED |
| B03-099 | Markets > Assets > Who leads whom (fold) | In the 44 × 44 grid the row labels are at the far left and the cells at the far right, with half the card empty between. | LAYOUT | FREE | FIXED |
| B03-100 | Markets > Assets > Who leads whom (fold) | The grid's column labels are tiny vertical text. | LAYOUT | FREE | FIXED |
| B03-101 | Markets > Assets > Who leads whom (fold) | It is reference material: move it with Memory in prices. | MOVE | FREE | NOT NEEDED: Already a closed one-line fold under Background. |
| B03-102 | Markets > Assets > The wider market | No tile has a unit (is `+1.72` a percent; is VIX term `2.82` points). | MISSING | FREE | FIXED |
| B03-103 | Markets > Assets > The wider market | On the first two tiles the headline number and its 20-day change are the same figure twice: Concentration `-1.71 (-1.71 20d)`, Small vs big `-6.42 (-6.42 20d)`. | WRONG | FREE | FIXED |
| B03-104 | Markets > Assets > The wider market | The live chips say `since 00:00 London` while the board note and the tile hover say `the move since the close`. | CONTRADICTION | FREE | FIXED |
| B03-105 | Markets > Assets > The wider market | A hover prints `live 2685.5649999999996`. | WORDING | FREE | FIXED |
| B03-106 | Markets > Assets > The wider market | The headline says `Large moves underneath` while dispersion fell 5.29 (z -1.2). | MISLEADING | FREE | FIXED |
| B03-107 | Markets > Assets > The wider market; World > World monitor | Natural gas is `3 sessions behind (last 2026-12-22)` on Assets while World shows natural gas as of Mon 28 Dec. | CONTRADICTION | FREE | FIXED |
| B03-108 | Markets > Assets > The wider market | Nine tiles leave a tenth slot empty. | LAYOUT | FREE | FIXED |
| B03-109 | Markets > Assets > The wider market | The block belongs with indices (Macro > Markets, or only under the Indices filter), not at the foot of an all-asset page. | MOVE | FREE | FIXED |
| B03-110 | Markets > Assets > The wider market | The tiles are description but are not marked as such. | MISSING | FREE | FIXED |
| B03-111 | Markets > Assets > The wider market | Tiles lack a one-line meaning ("small caps lag large by 6.4 points over 20 days") and a 60-day spark line. | MISSING | FREE | WISH: The meaning line is built (tiles from desk-terminal.html:1542); the 60-day line is not. |
| B03-112 | Markets > Assets > EM and credit | No tile carries a date. | STALE | FREE | FIXED |
| B03-113 | Markets > Assets > EM and credit | `CCC spread 13.36` and `EM dollar index 133.79` have no units. | MISSING | FREE | FIXED |
| B03-114 | Markets > Assets > EM and credit | The change window is given as `over 20 prints`. | WORDING | FREE | FIXED |
| B03-115 | Markets > Assets > EM and credit; The wider market | `MOVE 88.69 (-6.61)` is printed twice on the tab, four tiles apart (and again on Rates / Macro). | MOVE | FREE | FIXED |
| B03-116 | Markets > Assets > EM and credit; stress strip | High yield is `353bp` on the stress strip while CCC is `13.36` (presumably %) here: two unit styles for one family. | WORDING | FREE | FIXED |
| B03-117 | Markets > Assets > EM and credit | The tiles show levels but do not say good or bad; no 1-year percentile. | MISSING | FREE | WISH: Needs a one-year percentile for each tile. |
| B03-118 | Markets > Assets > EM and credit | The sparklines have no axis. | LAYOUT | FREE | FIXED |
| B03-119 | Markets > Assets > EM and credit | The block duplicates credit panels on Macro and the stress strip; fold or merge it into the strip. | MOVE | FREE | FIXED |
| B03-120 | Markets > Assets (whole tab) | Order on page: it should run strength line, filters, cards, vol clock (chips, dials, forward record), vol table folded, When markets move, then the reference folds. | LAYOUT | FREE | LATER: does not change the morning read |
| B03-121 | Markets > Monitor > Toolbar | `updated 09:37 UTC` where the rest of the slice says London (the two differ in summer). | WORDING | FREE | FIXED |
| B03-122 | Markets > Monitor > Toolbar | `Saved monitors: sign in first` showed under the reviewer's stubbed owner login; probably the harness, to be checked on the live site. | CHECK | - | NOT A FAULT |
| B03-123 | Markets > Monitor > Toolbar | The Density button tightens rows (35 to 29 px) but its label did not visibly change. | CHECK | FREE | NOT A FAULT |
| B03-124 | Markets > Monitor > Toolbar | There are no preset monitors for FX crosses, Metals and energy, or My favourites. | MISSING | FREE | FIXED |
| B03-125 | Markets > Monitor > Toolbar | The stars set on the Assets tab are not offered as a monitor here. | MISSING | FREE | NOT A FAULT |
| B03-126 | Markets > Monitor > Toolbar | Save, Save as, Delete, Add, row move and remove, and the "high and medium" release option were not tested by the reviewer. | CHECK | - | FIXED 2026-12-31 (add, move, remove and the release filter tried by hand; the filter was right; Add now takes XAUUSD, nasdaq. Save, Save as and Delete are covered by their tests only, not pressed on the live site) |
| B03-127 | Markets > Monitor > Table; Assets cards; World > What moved | Three unlabelled "today" figures for one market: WTI `-0.25%` (Monitor 24h) against `+1.00%` (card); SPX500 `+0.24%` against `-0.04%`; NQ `+0.57%` against `-0.16%`; silver `+1.90%` against `+1.29%` (card) and `+1.85%` (What moved). | CONTRADICTION | FREE | FIXED |
| B03-128 | Markets > Assets, Monitor, World | Four bases for "today" are in use (since 00:00 London on cards, 24h on Monitor, since 22:00 London in What moved, close-to-close in World) and none is named on the face. | MISSING | FREE | FIXED |
| B03-129 | Markets > Monitor > Table | UK100's 24h is a dash (`–`) with no reason given (the UK was shut on Monday). | MISSING | FREE | FIXED |
| B03-130 | Markets > Monitor > Table | The next release is `USD FOMC Meeting Minutes in 33h` on all 17 rows, including DAX, FTSE and Bitcoin, so the column and its sort carry nothing. | MISLEADING | FREE | FIXED |
| B03-131 | Markets > Monitor > Table | The range-used bar is small. | LAYOUT | FREE | FIXED |
| B03-132 | Markets > Monitor > Table | The table cannot answer "where are the levels": no distance to the nearest unhit line. | MISSING | FREE | FIXED |
| B03-133 | Markets > Monitor > Table | There is no "since open (u)" column beside 24h to tie the table to the cards. | MISSING | FREE | FIXED |
| B03-134 | Markets > Monitor > Table | There is no yesterday's-range column. | MISSING | FREE | FIXED |
| B03-135 | Markets > Monitor > Table | There is no spread column. | MISSING | FREE | WISH: A spread column is for execution, not for reading the morning. |
| B03-136 | Markets > Monitor > Table | The next-release column does not use the market's own currency (DAX should show a euro-area release). | MISSING | FREE | FIXED |
| B03-137 | Markets > Monitor > Table | Rows have no sparkline. | MISSING | FREE | FIXED |
| B03-138 | Markets > Monitor | There is no session view (Asia / London / New York range and where price sits in each). | MISSING | FREE | FIXED |
| B03-139 | Markets > Monitor > Levels & trade plan (fold) | The fold is empty (`No market here has a sized card with a plan today.`) on any day without a sized card; it should then list the forecast lines and the distance to each. | MISSING | FREE | FIXED |
| B03-140 | Markets > Monitor > Footnote | The footnote explains `u` (`u is the day's usual move from the open`) but no column is in u. | WORDING | FREE | FIXED |
| B03-141 | Markets > World > World monitor | The chip `Yields Mon 28 Dec · 2 rows older` sits over nine yield rows dated before 28 Dec; "older" means behind its own normal lag, which the chip does not say. | MISLEADING | FREE | LABELLED |
| B03-142 | Markets > World > World monitor | The chip `OANDA Mon 28 Dec · 1 row older` sits over two rows dated 24 Dec. | MISLEADING | FREE | LABELLED |
| B03-143 | Markets > World > World monitor | Australia's yields at Wed 23 Dec carry no amber chip while the ASX row at Thu 24 Dec does. | STALE | FREE | FIXED |
| B03-144 | Markets > World > World monitor | US 2y and US 10y both show exactly `0.0bp` on the day; US figures are whole basis points while others have decimals. | CHECK | FREE | NOT A FAULT |
| B03-145 | Markets > World > World monitor | `DXY +0.29%` sits directly above `Fed broad dollar -0.27%`: different days (28 Dec against 24 Dec), dated, but opposite signs on adjacent rows. | MISLEADING | FREE | LABELLED |
| B03-146 | Markets > World > World monitor | US natural gas `-9.52%` (z -2.3) is the largest move on the screen and nothing marks it; it may be a contract roll. | CHECK | FREE | NOT A FAULT |
| B03-147 | Markets > World > World monitor | UK 2y `4.48%` and UK 10y `5.04%` are dated Thu 17 Dec, six trading days old: a data failure (flagged on the row). | STALE | FREE | LABELLED |
| B03-148 | Markets > World > World monitor; FX performance | Nine rows (seven majors, gold, silver) repeat with identical numbers in the World monitor and FX performance; link them or drop the majors from the monitor. | MOVE | FREE | NOT NEEDED: Two boards with different purposes; dropping rows adds nothing. |
| B03-149 | Markets > World > World monitor | There are no VIX, MOVE, high-yield spread or Bitcoin rows. | MISSING | FREE | WISH: These are on Today and Macro; adding them to World can wait. |
| B03-150 | Markets > World > World monitor | There is no 2s10s (curve) row per country. | MISSING | FREE | WISH: The curve per country is on Rates; a World row can wait. |
| B03-151 | Markets > World > World monitor | There is no 1M column. | MISSING | FREE | WISH: One more window in a wide table. |
| B03-152 | Markets > World > World monitor | Rows with a z of 2 or more (either sign) are not highlighted. | MISSING | FREE | FIXED |
| B03-153 | Markets > World > World monitor | There is no "today so far" column from live prices, so World does not tie to the tape. | MISSING | FREE | FIXED |
| B03-154 | Markets > World > World monitor | Asian indices are CFD prints, not cash index closes (free from the exchanges' files; otherwise a paid index feed). | MISSING | FREE | WISH: Needs new exchange files for cash closes. |
| B03-155 | Markets > World > What moved and why | It says `No market has moved more than one ordinary day's move; the largest is EUR/NOK -0.29% (z -0.7)` while Assets shows Platinum `+4.04u (+4.68%, range used 177%)` and Palladium `+3.16u (+3.97%)`. | WRONG | FREE | FIXED |
| B03-156 | Markets > World > What moved and why | Its 46 markets leave out platinum, palladium, natural gas and the four agriculturals, and the sentence does not say so. | MISSING | FREE | FIXED |
| B03-157 | Markets > World > What moved and why | It ranks by z while the cards rank by u, so the two tabs name different top movers. | CONTRADICTION | FREE | LABELLED |
| B03-158 | Markets > World > What moved and why | Its "session" starts 22:00 London (`12.1 h into the session`) while the cards' day starts 00:00 London, so silver is `+1.85%` here and `+1.29%` on its card. | CONTRADICTION | FREE | LABELLED |
| B03-159 | Markets > World > What moved and why | `biggest part HH:MM-HH:MM (139% of the move)` reads oddly. | WORDING | FREE | FIXED |
| B03-160 | Markets > World > What moved and why | `Something would seem to fit this move 18% of the time with as many items at random times` is machine-sounding. | WORDING | FREE | FIXED |
| B03-161 | Markets > World > What moved and why | The same four Cuba / dollar headlines repeat under five rows. | LAYOUT | FREE | FIXED |
| B03-162 | Markets > World > What moved and why | It says `Nothing unusual so far` and then shows ten movers in 1,105 to 1,257 px of small grey text; on quiet days fold to the sentence plus three rows. | LAYOUT | FREE | FIXED |
| B03-163 | Markets > World > FX performance | There are no carry (rate gap) or 1M realised-vol columns to read performance against yield and risk. | MISSING | FREE | WISH: Carry and vol are on the carry board; joining them here can wait. |
| B03-164 | Markets > World > FX performance | Rows have no 60-day spark line. | MISSING | FREE | WISH: A small line per row is a drawing extra. |
| B03-165 | Markets > World > Currency against currency; FX performance | The matrix and the table beside it differ for the same cross on the same closes: EUR/GBP 1D `-0.20%` (table) against `-0.18%` (matrix); EUR/JPY `+0.18` against `+0.16`; GBP/JPY `+0.36` against `+0.35`; CAD/JPY `+0.46` against `+0.45`; EUR/CHF `-0.03` against `-0.02`; EUR/NZD `-0.08` against `-0.07`; GBP/CAD `-0.10` against `-0.11`; NZD/CAD `-0.21` against `-0.22`; 1W EUR/GBP `-0.29` against `-0.28`; YTD EUR/GBP `-4.19` against `-4.18`. | CONTRADICTION | FREE | FIXED |
| B03-166 | Markets > World > Currency against currency | The card is 391 px beside a 1,146 px table, leaving 750 px empty under it (room for a ranked bar of the eight averages). | LAYOUT | FREE | FIXED |
| B03-167 | Markets > World > Currency against currency | It duplicates the Currencies tab's strength board in intent (that one live, this one closes) and the card does not say so. | MOVE | FREE | LABELLED |
| B03-168 | Markets > World > Currency against currency | There is no "today so far" window from live prices. | MISSING | FREE | NOT NEEDED: World's grid is daily closes and says so (t/fxPerfView.js:67); the today grid is on Currencies (t/fxMatrixView.js:39), so a second would repeat it. |
| B03-169 | Markets > Assets, Monitor, World (whole slice) | The slice was seen at 1500 × 1000 only; no narrow or phone width was reviewed. | CHECK | - | CHECKED |

## fr04 Markets > Pair, Deep dive, Chart, River

| ID | Where | Issue | Kind | Data | Status |
|---|---|---|---|---|---|
| B04-001 | Markets > Pair > "Level engine" promo strip | A link about another tab (`The chance price touches a level today or this week ... open ›`) is the first thing on a market page; it should sit beside the level ladder. | MOVE | FREE | FIXED |
| B04-002 | Markets > Pair > "Level engine" promo strip | The touch odds themselves are not on the ladder rows; the reader is sent off the page for them. | MISSING | FREE | BUILT already (31 Dec check) |
| B04-003 | Markets > Pair > Market picker, favourites | A red `SILVER` chip sits beside the favourites pill with no explanation, stays `SILVER` on every market and reads as an alert. | WORDING | FREE | FIXED |
| B04-004 | Markets > Pair > Market picker, favourites | The opened favourites fold (three buttons and a paragraph) takes 90 px above the price for a feature with nothing in it (`FAVOURITES 0`); it should stay shut by default. | LAYOUT | FREE | NOT A FAULT |
| B04-005 | Markets > Pair > Market picker, favourites | There is no row of the owner's few traded markets as one-click chips with today's move in u. | MISSING | FREE | BUILT already (31 Dec check) |
| B04-006 | Markets > Pair > Price strip | The strip does not show its update time (hover only). | MISSING | FREE | FIXED |
| B04-007 | Markets > Pair > Price strip | `u` is not explained on the strip (only in a hover lower down). | WORDING | FREE | FIXED |
| B04-008 | Markets > Pair > Price strip | The move is shown in u only; pips/points and % are not beside it. | MISSING | FREE | LABELLED |
| B04-009 | Markets > Pair > Price strip; NOW block | Price, u and range used repeat in the NOW block 500 px lower; merge the two. | MOVE | FREE | FIXED |
| B04-010 | Markets > Pair > Header chips and "Next levels" | One fact in three wordings: `NO CALL` chip here, `FLAT` on the strip, `● FLAT / NO CALL` in the call fold. | WORDING | FREE | FIXED |
| B04-011 | Markets > Pair > Header chips and "Next levels" | The odds of touching each next level today are not shown. | MISSING | FREE | BUILT already (31 Dec check) |
| B04-012 | Markets > Pair > Chart with timeframe pills | On 4h and 1d the day's lines collapse into a stack of overlapping labels at the right edge (1d spans two years; today's lines mean nothing there). | LAYOUT | FREE | FIXED |
| B04-013 | Markets > Pair > Chart with timeframe pills | On 5m some lines fall outside the scale and are simply absent, with no note. | BROKEN | FREE | FIXED |
| B04-014 | Markets > Pair > Chart with timeframe pills | The price tag on the chart lags the strip (chart `1.06726` while the strip said `1.06703`). | CONTRADICTION | FREE | FIXED |
| B04-015 | Markets > Pair > Chart with timeframe pills (USDJPY 1d) | USDJPY 1d shows an extra line `ST fair (underpowered) 158.38` that is not in the ladder and appears on no other timeframe or market. | WRONG | FREE | LABELLED |
| B04-016 | Markets > Pair > Chart with timeframe pills | The chip says `forming · opened HH:00 UTC` while every other time on the page is London. | WORDING | FREE | FIXED |
| B04-017 | Markets > Pair > Chart with timeframe pills | There is no visible legend for the dotted lines beyond the right-edge tags. | MISSING | FREE | LABELLED |
| B04-018 | Markets > Pair > Chart; Markets > Chart | The Pair chart and the Chart tab are two charts of the same market drawing two different ladders; merge into one chart component. | MOVE | FREE | WISH: Merging two chart components is a large rebuild. |
| B04-019 | Markets > Pair > Chart with timeframe pills | 4h and 1d should draw weekly range lines in place of the day's lines; they do not. | MISSING | FREE | WISH: Weekly lines on 4h and 1d need a new line set on the chart. |
| B04-020 | Markets > Pair > Chart with timeframe pills | Yesterday's high/low, the gamma sign-change price and the main walls cannot be drawn as optional lines, so chart and ladder are not one picture. | MISSING | FREE | FIXED |
| B04-021 | Markets > Pair > Signal / noise switch | The "latest" date differs by market (28 Dec for EURUSD and Gold, 24 Dec for USDJPY, 23 Dec for NQ) and the shading stops there, with no reason and no stale mark. | STALE | FREE | FIXED |
| B04-022 | Markets > Pair > Signal / noise switch | The legend text is very small and the whole chart turns one flat colour, which hides the candles. | LAYOUT | FREE | FIXED |
| B04-023 | Markets > Pair > Signal / noise switch | A one-line chip under the chart (`Dollar-led, 3.5×, to 28 Dec`) would serve better than a full background. | LAYOUT | FREE | FIXED |
| B04-024 | Markets > Pair > NOW block (USDJPY) | The NOW block says `retail long 65%` while the analysts' point on the same page says `Retail is heavily short JPY (USD_JPY 99.4% long USD)`. | CONTRADICTION | FREE | FIXED |
| B04-025 | Markets > Pair > NOW block (EURUSD) | EURUSD showed `−0.00%`. | WORDING | FREE | FIXED |
| B04-026 | Markets > Pair > NOW block | The block's time is in the hover only; the retail figure's own time is not visible. | MISSING | FREE | LABELLED |
| B04-027 | Markets > Pair > NOW block | Five short lines in three colours and sizes. | LAYOUT | FREE | FIXED |
| B04-028 | Markets > Pair > NOW block | The Asia and London session ranges are in u only, not pips/points. | MISSING | FREE | FIXED |
| B04-029 | Markets > Pair > NOW block | There is no New York row once New York opens. | MISSING | FREE | FIXED |
| B04-030 | Markets > Pair > Level ladder | The price-now row shows the move from the open (EURUSD `−0.01u`, NQ `−0.42u`, USDJPY `+0.50u`) in a column the footnote defines as `the distance from the price now`; on NQ `today's low −0.02u` sits under `price now −0.42u`. | WRONG | FREE | FIXED |
| B04-031 | Markets > Pair > Level ladder; Markets > Chart > Forecast lines | Same market, same day, two sets of forecast lines: EURUSD high p50 `1.06931` on Pair, `1.06956` on Chart; p75 `1.07091` vs `1.07151`; p90 `1.07272` vs `1.07335`; low p50 `1.06515` vs `1.06493`; Gold high p50 `3631.8` vs `3632.50`; low p75 `3554.4` vs `3556.11`. The footnote admits `three ladders`. | CONTRADICTION | FREE | FIXED |
| B04-032 | Markets > Pair > Level ladder | No option level is in the ladder although the page states a gamma sign-change price and two walls 600 px lower. | MISSING | FREE | FIXED |
| B04-033 | Markets > Pair > Level ladder | The panel does not say the lines are an untested size forecast, not a signal. | MISSING | FREE | LABELLED |
| B04-034 | Markets > Pair > Level ladder | The footnote is a 70-word wall. | LAYOUT | FREE | FIXED |
| B04-035 | Markets > Pair > Level ladder | The ladder should come straight after the price strip and does not. | LAYOUT | FREE | FIXED |
| B04-036 | Markets > Pair > Level ladder | There is no "pips from price" column. | MISSING | FREE | FIXED |
| B04-037 | Markets > Pair > Level ladder | There is no "reached so far today / odds of reaching by 22:00" column, nor "which comes first" for the two nearest levels. | MISSING | FREE | BUILT already (31 Dec check) |
| B04-038 | Markets > Pair > "The call" fold | Gold's score `−0.33` and EURUSD's `−0.15` both read `too weak for a call` while the hover says `0.15 is a lean, 0.35 firm`; the threshold for a call is not shown. | MISLEADING | FREE | FIXED |
| B04-039 | Markets > Pair > "The call" fold | The top layers shown do not sum to the score (USDJPY `+0.056` vs `+0.13`; NQ `+0.238` vs `+0.26`) and nothing says so. | MISLEADING | FREE | FIXED |
| B04-040 | Markets > Pair > "The call" fold (Gold) | Gold's `options level near 3637` matches no option level on the site today (sign change `3633.3`; Chart `Gamma flip 3620.45` and `GEX flip 3643.51`; week open `3636.2`). | WRONG | FREE | FIXED |
| B04-041 | Markets > Pair > "The call" fold (Gold) | `today's session range is minimal` was written at 06:52; by 09:40 range used was 49%. | STALE | FREE | FIXED |
| B04-042 | Markets > Pair > "The call" fold (NQ) | `about 1.5% lower` in the commentary against the options card's `−1.11%` for the same 27585 (the commentary used the 06:52 price). | STALE | FREE | FIXED |
| B04-043 | Markets > Pair > "The call" fold (USDJPY) | USDJPY carries an `EVIDENCE FOR` chip on a no-view, and its "strongest evidence for" sentence says the evidence is too small. | MISLEADING | FREE | FIXED |
| B04-044 | Markets > Pair > "The call" fold | `CHANGED: the bias system's read of this market changed in the last few sessions` never says what changed, from what, or when. | MISSING | FREE | LABELLED |
| B04-045 | Markets > Pair > "The call" fold | On a FLAT day the trader gets no plan at all: no size plan (range left today, the two nearest levels and their touch odds, the hour ranges usually expand). | MISSING | FREE | BUILT already (31 Dec check) |
| B04-046 | Markets > Pair > "The call" fold | Six lines of small grey text, with three chips saying the same thing. | LAYOUT | FREE | LATER: does not change the morning read |
| B04-047 | Markets > Pair > "The call" fold | The fold does not open by itself when there is a call. | MISSING | FREE | FIXED |
| B04-048 | Markets > Pair > "The call" fold | The score is not drawn on a small scale bar with the call threshold marked. | MISSING | FREE | FIXED |
| B04-049 | Markets > Pair > "The desk's full reasoning" fold | Empty on 4 of 4 markets: a titled box opens onto `The desk wrote nothing beyond the commentary above for this market`; hide the row when empty. | LAYOUT | FREE | FIXED |
| B04-050 | Markets > Pair > "What drives this" (short) | It answers what pushes the dollar, not this market: `11 of the 18 points are about the dollar alone` (EURUSD), 15 of 15 on Gold, 13 of 20 on USDJPY; for Gold not one point is about gold. | MISLEADING | FREE | FIXED |
| B04-051 | Markets > Pair > "What drives this" (short) (NQ) | NQ shows a red `HEADWIND` chip directly under a call section that says `LEAN BULLISH ... score +0.26`: two opposite one-word reads 150 px apart. | CONTRADICTION | FREE | FIXED |
| B04-052 | Markets > Pair > "What drives this" (short) | The figures inside are dated to 24 Dec (`HY 353bp`, `IG 96bp`, `SOFR−IORB +7bp`); inputs 5 to 6 days old are said only in the full view. | STALE | FREE | FIXED |
| B04-053 | Markets > Pair > "What drives this" (short) | Phrases a reader cannot use: `the CSI exposure tiers tested as null (no-gate)`; `The board calls the state 'widening / wide vs 1 year' on the percentile rule`. | WORDING | FREE | FIXED |
| B04-054 | Markets > Pair > "What drives this" (short) | Four 60-word paragraphs in solid green and red; no number stands out; cut each point to one line with one bold figure. | LAYOUT | FREE | FIXED |
| B04-055 | Markets > Pair > "What drives this" (short) | It sits before the rates and options cards; it should follow them. | LAYOUT | FREE | FIXED |
| B04-056 | Markets > Pair > "What drives this" (short) (Gold) | Gold has no gold-specific drivers: real-yield change, central-bank and ETF demand, COT (ETF holdings free from issuers). | MISSING | FREE | WISH: Gold drivers are on the Gold board; ETF and central-bank demand need new data. |
| B04-057 | Markets > Pair > "What drives this" (short) (NQ) | Nasdaq has no index-specific drivers: earnings dates, breadth, real yields, VIX term structure. | MISSING | FREE | WISH: Breadth and earnings dates need new data. |
| B04-058 | Markets > Pair > "What drives this" (short) (USDJPY) | USDJPY has no pair-specific drivers: the intervention zone and BoJ meeting pricing. | MISSING | FREE | WISH: An intervention zone needs a kept source; Bank of Japan pricing is already in the pair story. |
| B04-059 | Markets > Pair > "What drives this" (full) | `20-day change in US 2y is +11 bp` in the text against the Rates card below `US 2Y 4.85% +16bp / 20 sessions` (text runs to 24 Dec, card to 28 Dec). | CONTRADICTION | FREE | FIXED |
| B04-060 | Markets > Pair > "What drives this" (full) | The Fed rate is written three ways on one page: `USD 4.125`, `4.00–4.25%`, `a policy rate of 4.14%`. | CONTRADICTION | FREE | FIXED |
| B04-061 | Markets > Pair > "What drives this" (full) (USDJPY) | The text says `JGB 2.765% (25 Dec)` and `JPY −227.5bp` while the Rates card says `no JPY 10Y in the feed`. | CONTRADICTION | FREE | FIXED |
| B04-062 | Markets > Pair > "What drives this" (full) | `10y gaps to the US are EUR −171bp` against the EURUSD Rates card `10Y −1.67pp`. | CONTRADICTION | FREE | FIXED |
| B04-063 | Markets > Pair > "What drives this" (full) | `CPI 2.2% ... up from −0.062% ... for 2026-11` reads as a data fault. | WRONG | FREE | FIXED |
| B04-064 | Markets > Pair > "What drives this" (full) | `Quarterly GDP data describes Q3 (latest 1 Jul)`: the date does not read as Q3's latest. | WRONG | FREE | FIXED |
| B04-065 | Markets > Pair > "What drives this" (full) (USDJPY) | A point is cut off mid-word: `...narrowing as the BoJ hikes, which i`. | WORDING | FREE | FIXED |
| B04-066 | Markets > Pair > "What drives this" (full) | Grammar: `1 input weren't available`. | WORDING | FREE | FIXED |
| B04-067 | Markets > Pair > "What drives this" (full) | Code names shown: `macro-regime-fx for 24 Dec is real up\|credit tighter\|curve normal`, `dReal 0.14`, `dCredit −0.24`, `CONTINUE tag (ratio 1.303)`, `daily-read ivrv`, `fx chg20d`, `trough scorecard business confidence`. | WORDING | FREE | FIXED |
| B04-068 | Markets > Pair > "What drives this" (full) | `(figures for several countries; the analyst marked it without saying why)` is appended to about half the points. | WORDING | FREE | FIXED |
| B04-069 | Markets > Pair > "What drives this" (full) | The list of missing inputs (RBNZ statement, Credit quality 6 days old, two yield feeds `no data`, Fed path 5 days old) is honest but placed at the bottom of the full view only. | LAYOUT | FREE | FIXED |
| B04-070 | Markets > Pair > "What drives this" (full) | It is the same dollar essay on every market with the sign flipped, about 2,000 px of prose. | LAYOUT | FREE | LABELLED |
| B04-071 | Markets > Pair > "What drives this" (full) | This is the Macro tab's content; the full view belongs in Deep dive > Context, with shared dollar points shown once under "The dollar today". | MOVE | FREE | FIXED |
| B04-072 | Markets > Pair > "What drives this" (full) | Figures in the text are not run through the same core values the cards use, so text and card can disagree. | MISSING | FREE | FIXED |
| B04-073 | Markets > Pair > "What drives this" (full) | The full text was read only for Gold and USDJPY; EURUSD and NQ full text was not captured by the reviewer. | CHECK | - | NOT A FAULT |
| B04-074 | Markets > Pair > Rates card | The 2-year gap chip reads `STALE · 24 DEC` but does not say why (Europe's and Japan's curves have not printed since 24 Dec, holiday). | MISSING | FREE | FIXED |
| B04-075 | Markets > Pair > Rates card | `2Y spread z EUR +0.97` sits beside `20d ... z −0.6` with no word on how they differ. | MISLEADING | FREE | LABELLED |
| B04-076 | Markets > Pair > Rates card (USDJPY) | USDJPY 5d change `+1.3` carries `z −0.1`: a positive change with a negative z, unexplained. | CHECK | FREE | NOT A FAULT |
| B04-077 | Markets > Pair > Rates card | The card ends `The 2Y yield-spread sleeve is a tested null for direction`: "sleeve" is jargon. | WORDING | FREE | FIXED |
| B04-078 | Markets > Pair > Rates card | The US curve's date (28 Dec) is in hovers only. | MISSING | FREE | FIXED |
| B04-079 | Markets > Pair > Rates card | There is no chart of the 2-year gap against the pair (60 to 120 days); for Gold no real-yield vs gold chart. | MISSING | FREE | BUILT already (31 Dec check) |
| B04-080 | Markets > Pair > Rates card | The next meeting date, priced move and probability for each leg are not in the card (the page already loads them). | MISSING | FREE | BUILT already (31 Dec check) |
| B04-081 | Markets > Pair > Rates card; Deep dive > Rates and value > Rates | The card is an exact duplicate on Pair and Deep dive; Deep dive should be the fuller version (history chart, meeting pricing). | MOVE | FREE | BUILT already (31 Dec check) |
| B04-082 | Markets > Pair > Options card; Markets > Chart > Option walls | One route holds three "flip" prices for EURUSD (`1.0993` shown on the card, `1.0739`, `1.1058`); Chart draws `Gamma flip 1.07391`, and for Gold `Gamma flip 3620.45` and `GEX flip 3643.51` against the card's `3633.3`. | CONTRADICTION | FREE | FIXED |
| B04-083 | Markets > Pair > Options card; Deep dive > Options | Walls are futures strikes shifted by the live futures-spot gap, so they print as odd prices and drift by the minute: EURUSD call wall `1.07155` on Pair, `1.07152` in Deep dive ten minutes later; Gold `3786.69` vs `3786.97`; Gold sign change `3633.3` vs `3633.6`. | CONTRADICTION | FREE | FIXED |
| B04-084 | Markets > Pair > Options card | EURUSD max pain (`1.11655`, 4.6% above price for a 10-day expiry) gets a long excuse paragraph; Gold's (`3816.69`, 5.7% above) gets none. | MISLEADING | FREE | LABELLED |
| B04-085 | Markets > Pair > Options card | The card's `1.25 puts per call` (EURUSD) and `0.53` (Gold) are the whole book; the main-expiry ratio is 1.49 / 0.52, so another tab could show 1.49 for EURUSD. | CHECK | FREE | LABELLED |
| B04-086 | Markets > Pair > Options card; Deep dive > Carry against vol | The option-book data holds a risk reversal of `+2.35` (EURUSD) and `+0.55` (Gold) while Deep dive's skew shows `RR 1M −0.71` and `−1.09`: opposite signs for one name (flagged for the Options reviewer). | CHECK | FREE | LABELLED |
| B04-087 | Markets > Pair > Options card | A 70-word caveat paragraph in small grey text sits under the gauge. | LAYOUT | FREE | FIXED |
| B04-088 | Markets > Pair > Options card | Strikes are not shown as the exchange strike with its spot equivalent beside it (`6E 1.0750 strike ≈ 1.0715 spot`). | MISSING | FREE | FIXED |
| B04-089 | Markets > Pair > Options card | The implied move to expiry is not shown as a band (`±0.96%` appears only inside the max-pain paragraph). | MISSING | FREE | BUILT 31 Dec |
| B04-090 | Markets > Pair > Options card (NQ) | There are no 0-1 day expiry option levels for NQ; needs the IBKR data allowance (paid, already captured for futures options). | MISSING | PAID LATER | PAID LATER |
| B04-091 | Markets > Pair > Options card; Deep dive > Options | The card is an exact duplicate on Pair and Deep dive; Deep dive should be the fuller view (open interest by strike). | MOVE | FREE | BUILT already (31 Dec check) |
| B04-092 | Markets > Pair > "Deep read" box | No read was shown for any of the four markets (none written today); the box is empty until pressed and does not show yesterday's read with its date. | MISSING | FREE | BUILT already (31 Dec check) |
| B04-093 | Markets > Pair > "Deep read" box | 170 px of explanation around two buttons. | LAYOUT | FREE | FIXED |
| B04-094 | Markets > Pair > "Deep read" box | The morning run does not write the read automatically for the owner's favourite markets (about a cent each). | MISSING | FREE | NOT NEEDED: Running reads automatically is a new paid call, which the owner's free-data rule excludes. |
| B04-095 | Markets > Pair > "Deep read" box | The Analyse and Desk read buttons were not pressed (paid), so the written read itself was not reviewed. | CHECK | - | NOT FIXED |
| B04-096 | Markets > Pair > "The desk's view" fold | Machine phrasing throughout: `Leg read is clean`, `currency ruling`, `the state card is BEAR (the levels read)`, `rally signal true`. | WORDING | FREE | FIXED |
| B04-097 | Markets > Pair > "The desk's view" fold (NQ) | NQ's note ends on a fragment: `Swing 0-10d and 11-30d open`. | WORDING | FREE | FIXED |
| B04-098 | Markets > Pair > "The desk's view" fold | EURUSD's `state card is BEAR` and USDJPY's `BULL` sit on pages whose call is `FLAT`, with only `it does not set the call` to reconcile them. | MISLEADING | FREE | FIXED |
| B04-099 | Markets > Pair > "The desk's view" fold | Its one useful fact (each leg's bias and conviction) belongs as two chips beside the currency chips at the top; the fold is reference and should stay shut. | MOVE | FREE | FIXED |
| B04-100 | Markets > Pair > Surprises since the last close | The panel hides itself when nothing printed and the page does not say "no high-impact prints in the last 24 hours". | MISSING | FREE | FIXED |
| B04-101 | Markets > Pair > Surprises since the last close | Nothing on the Pair page lists today's or this week's events for the market (releases, central-bank dates, option expiries, usual size of reaction); the only mention is `Fed minutes 30 Dec 19:00` inside commentary. The reviewer calls it the biggest gap on the page. | MISSING | FREE | FIXED |
| B04-102 | Markets > Pair > Surprises since the last close | The panel was hidden on all four markets, so it was never seen populated. | CHECK | - | NOT FIXED |
| B04-103 | Markets > Pair > "More on <market>" links | There are no links to the same market on Chart and River. | MISSING | FREE | FIXED |
| B04-104 | Markets > Pair (whole page) | Order on page: it should run strip merged with NOW, ladder, chart, events, the call, Rates and Options, What drives this (short), then Analyse box, desk view and links. | LAYOUT | FREE | FIXED |
| B04-105 | Markets > Pair > chart | The "Levels & trade plan" entry zone and invalidation never appeared (all four calls FLAT), so it was not reviewed. | CHECK | - | NOT A FAULT |
| B04-106 | Markets > Pair | There is no same-day correlation with the three closest markets or a hedge suggestion on the Pair page. | MISSING | FREE | WISH: Correlations has it; a same-day block on Pair can wait. |
| B04-107 | Markets > Deep dive > header | There is no "all sections" view for a morning read-through. | MISSING | FREE | FIXED |
| B04-108 | Markets > Deep dive > Rates and value > Rates | On EURUSD the card is 663 px tall with 300 px of content (forced to the tallest card's height). | LAYOUT | FREE | FIXED |
| B04-109 | Markets > Deep dive > Rates and value > Rates; Short-term fair value | The fair value card's `2Y gap now −1.78` and `10Y gap now −1.71` disagree with the Rates card beside it (`−182.8 bp` and `−1.67pp`). | CONTRADICTION | FREE | FIXED |
| B04-110 | Markets > Deep dive > Rates and value > Fair value · both legs | The sparklines have no axis or dates. | MISSING | FREE | WISH: Axis labels on small lines are polish. |
| B04-111 | Markets > Deep dive > Rates and value > Fair value · both legs | `Rich base and cheap quote is the stretched side of the pair` is hard to parse. | WORDING | FREE | FIXED |
| B04-112 | Markets > Deep dive > Rates and value > Fair value · both legs | Half the card is empty on EURUSD. | LAYOUT | FREE | FIXED |
| B04-113 | Markets > Deep dive > Rates and value > Fair value · both legs (Gold) | For Gold the title `both legs` sits over one leg (USD only). | WRONG | FREE | FIXED |
| B04-114 | Markets > Deep dive > Rates and value > Fair value · both legs (Gold) | The card adds nothing gold-specific: no gold against real yields or its own long-run real price. | MISSING | FREE | WISH: Gold against real yields is on the Gold board; a long-run real price is new work. |
| B04-115 | Markets > Deep dive > Rates and value > Fair value (indices) | Indices have no earnings-yield minus real-yield line (index P/E needs a free source such as multpl-style data, or a paid one). | MISSING | FREE | WISH: Needs an earnings-yield source. |
| B04-116 | Markets > Deep dive > Rates and value > Short-term fair value | `gap −473p (−4.25%, z −3.90)` and `fair value 1.11420` are printed large on a model the card says did no better than chance; the green `−473p` out-shouts the amber caveat and reads as a buy signal. | MISLEADING | FREE | FIXED |
| B04-117 | Markets > Deep dive > Rates and value > Short-term fair value | The chart has no axis values or dates beyond the caption. | MISSING | FREE | FIXED |
| B04-118 | Markets > Deep dive > Rates and value > Short-term fair value | The card should be folded by default or marked reference, with the verdict sentence first and the gap figure shrunk. | LAYOUT | FREE | FIXED |
| B04-119 | Markets > Deep dive > Rates and value > Short-term fair value (Gold) | The card is absent for Gold. | MISSING | FREE | WISH: Needs a new gold model. |
| B04-120 | Markets > Deep dive > Positioning and options > Positioning | The COT report date is `2026-12-21` although the site now takes two CFTC reports a week; whether 21 Dec is the newest is not stated. | CHECK | FREE | FIXED |
| B04-121 | Markets > Deep dive > Positioning and options > Positioning | The net-share sparkline has no axis. | MISSING | FREE | WISH: An axis on a small line is polish. |
| B04-122 | Markets > Deep dive > Positioning and options > Positioning | The percentile window (1 year? 3 years?) is not stated on the card (`0th pct`). | MISSING | FREE | FIXED |
| B04-123 | Markets > Deep dive > Positioning and options > Positioning | The week-on-week change in contracts is not shown. | MISSING | FREE | BUILT 31 Dec |
| B04-124 | Markets > Deep dive > Positioning and options > Positioning | Its headline (percentile and state) deserves a chip on the Pair page. | MOVE | FREE | FIXED |
| B04-125 | Markets > Deep dive > Positioning and options > Carry against vol | The skew figures are 2.5 hours old and "delayed" in the data, but the card shows no time or "delayed" mark. | STALE | FREE | FIXED |
| B04-126 | Markets > Deep dive > Positioning and options > Carry against vol | The realised-vol window is not stated (`realised vol 6.95%`). | MISSING | FREE | FIXED |
| B04-127 | Markets > Deep dive > Carry against vol (Gold); Pair > What drives this | Gold `ATM 1M 23.9` here against the analysts' `front 26.65 vs back 25.02` on the Pair page. | CONTRADICTION | FREE | LABELLED |
| B04-128 | Markets > Deep dive > Positioning and options > Carry against vol | `earn it short` is advice-shaped on a description card. | WORDING | FREE | FIXED |
| B04-129 | Markets > Deep dive > Positioning and options > Carry against vol | Two unrelated things (carry, skew) share one card; skew belongs with the Options card, carry with Rates. | MOVE | FREE | NOT NEEDED: Rearranging two small blocks adds nothing for the reader. |
| B04-130 | Markets > Deep dive > Positioning and options > Carry against vol (Gold) | Gold's card is mostly a blank with `Not on the carry board.` | LAYOUT | FREE | LABELLED |
| B04-131 | Markets > Deep dive > Positioning and options > Carry against vol | Implied and realised vol are not on one line with their ratio and percentile (both are on the page in different cards). | MISSING | FREE | BUILT 31 Dec |
| B04-132 | Markets > Deep dive > Positioning and options > Carry against vol | The skew has no history percentile (free once history builds). | MISSING | FREE | WISH: Needs skew history to build up. |
| B04-133 | Markets > Deep dive > Positioning and options > Options | There is no open-interest-by-strike bar chart for the main expiry, which is what "walls" means visually. | MISSING | FREE | WISH: A new chart; the walls are already named in words. |
| B04-134 | Markets > Deep dive > How it behaves > When it moves (Seasonality) | `this month: +0.42%, up 71% of 17 years` reads as December 2026 so far, but it is the average of past Decembers; the euro is down about 2.4% over 20 days. | MISLEADING | FREE | FIXED |
| B04-135 | Markets > Deep dive > How it behaves > When it moves | Hour values are only in hovers; the strip has five tick labels and no scale. | MISSING | FREE | LABELLED |
| B04-136 | Markets > Deep dive > How it behaves > When it moves (Gold) | Gold's 22:00 cell is 0% (the daily break), unexplained. | MISSING | FREE | LABELLED |
| B04-137 | Markets > Deep dive > How it behaves > When it moves | The card is 695 px tall with 300 px of content. | LAYOUT | FREE | FIXED |
| B04-138 | Markets > Deep dive > How it behaves > When it moves | The hours strip would be more useful on the Pair page beside the NOW block. | MOVE | FREE | FIXED |
| B04-139 | Markets > Deep dive > How it behaves > When it moves | "Now" is not marked on the strip and the share of the day's range still to come by clock is not shown. | MISSING | FREE | FIXED |
| B04-140 | Markets > Deep dive > How it behaves > Memory in prices | The data ends `2026-08-21`, four months ago, yet `last 60d −0.39` is shown as current with no stale mark. | STALE | FREE | FIXED |
| B04-141 | Markets > Deep dive > How it behaves > Memory in prices | `halves −0.02 / +0.00` is unexplained shorthand; the stats line is cryptic. | WORDING | FREE | FIXED |
| B04-142 | Markets > Deep dive > How it behaves > Memory in prices | `last 60d −0.39` is a large negative figure given no comment beside a `NO MEMORY` chip. | MISLEADING | FREE | FIXED |
| B04-143 | Markets > Deep dive > How it behaves > Memory in prices | The card is reference and is not marked as such. | MOVE | FREE | FIXED |
| B04-144 | Markets > Deep dive > How it behaves > Who leads this market | Market names are mixed in one card: `EURSEK`, `GBP/CHF`, `DE30`, `GOLD`, `US2000`. | WORDING | FREE | FIXED |
| B04-145 | Markets > Deep dive > How it behaves > Who leads this market | The sample dates are not given and the card has no date. | MISSING | FREE | FIXED |
| B04-146 | Markets > Deep dive > How it behaves > Who leads this market | A full card says there is nothing, with six `NEAR MISS` rows open by default; fold them and collapse the card to one line when nothing passes. | LAYOUT | FREE | FIXED |
| B04-147 | Markets > Deep dive > How it behaves > Who leads this market | Same-day correlation with the three most related markets (which the rows already carry) is not shown for hedging. | MISSING | FREE | WISH: A hedging extra; Correlations covers it. |
| B04-148 | Markets > Deep dive > Context > Global Read; Pair strip; Chart | Three day-size figures for EURUSD today: this card `0.46%`; the best-per-line forecast's high-low p50 `0.50%`; the Pair strip's `range used 42%` implies about 0.42%. | CONTRADICTION | FREE | FIXED |
| B04-149 | Markets > Deep dive > Context > Global Read | The paragraph mixes clocks: `by 09:00 London` and `the 20–22 UTC hour`. | WORDING | FREE | FIXED |
| B04-150 | Markets > Deep dive > Context > Global Read | The rule `≥ 0.6 ATR by 09:00 London` was not evaluated for today although it was past 09:00. | MISSING | FREE | LABELLED |
| B04-151 | Markets > Deep dive > Context > Global Read | The card is undated. | MISSING | FREE | FIXED |
| B04-152 | Markets > Deep dive > Context > Global Read | Its one live fact (size conditioner on or off, fast-start rule fired or not) belongs as a chip in the Pair NOW block. | MOVE | FREE | FIXED |
| B04-153 | Markets > Deep dive > Context > Latest news | Headline times have no date or zone. | MISSING | FREE | LABELLED |
| B04-154 | Markets > Deep dive > Context > Latest news | The newest tier-1 headline deserves a line on the Pair page, not three clicks down. | MOVE | FREE | FIXED |
| B04-155 | Markets > Deep dive > Context > Latest news | The market's scheduled events for today and tomorrow are not shown beside the news. | MISSING | FREE | FIXED |
| B04-156 | Markets > Deep dive > Context > Precedent (On the chain, Gold) | Gold's own 20-day move is `Gold −1.6%` in one row and `Gold +1.3%` in the next under one "20-day" heading; the reviewer could not reconcile it. | CONTRADICTION | FREE | FIXED |
| B04-157 | Markets > Deep dive > Context > Precedent (EURUSD); Pair > What drives this | The chain row says `Bund − UST 10Y gap −10bp` while the analysts say `EUR −171bp (chg −9bp)`. | CONTRADICTION | FREE | NOT A FAULT |
| B04-158 | Markets > Deep dive > Context > Precedent | `seven windows in ten` is unexplained. | WORDING | FREE | FIXED |
| B04-159 | Markets > Deep dive > Context > Precedent | The card is undated. | MISSING | FREE | FIXED |
| B04-160 | Markets > Deep dive > Context > Precedent | Gold shows `No precedent row for this market.`; Gold and indices need a precedent row. | MISSING | FREE | LABELLED |
| B04-161 | Markets > Deep dive > Context > Precedent | The card is reference and is not marked as such. | MOVE | FREE | FIXED |
| B04-162 | Markets > Deep dive > Context > Research that names the market | Every summary is cut off mid-word (`...if this a`, `...carry-financed shor`, `...on tho`). | WORDING | FREE | FIXED |
| B04-163 | Markets > Deep dive > Context > Research that names the market | A raw `&nbsp;` shows in a paper title (`The Deflated Alpha Series&nbsp;`). | WORDING | FREE | FIXED |
| B04-164 | Markets > Deep dive > Context > Research that names the market | An internal id shows: `building on flow-fix-window-stop-pool-fade`. | WORDING | FREE | FIXED |
| B04-165 | Markets > Deep dive > Context > Research that names the market | Three papers have no year. | MISSING | FREE | FIXED |
| B04-166 | Markets > Deep dive > Context > Research that names the market | A single 440 px column runs 2,000 to 2,400 px tall with the other two-thirds of the page empty beside it. | LAYOUT | FREE | NOT A FAULT |
| B04-167 | Markets > Deep dive > Context > Research that names the market | Move it to the Research hub with a one-line link from here (`16 ideas and papers name EUR/USD →`), or fold it shut. | MOVE | FREE | NOT A FAULT |
| B04-168 | Markets > Deep dive > Context > Research that names the market | The slot shows untested proposals; it does not show the validated or null verdicts (the Evidence Book) that name this market. | MISSING | FREE | WISH: Study verdicts by market are on Record; linking them here can wait. |
| B04-169 | Markets > Deep dive (whole tab) | Cards that can age (memory, signal/noise, skew, COT) have no stale mark and date. | MISSING | FREE | FIXED |
| B04-170 | Markets > Deep dive | Deep dive for NQ and USDJPY was not opened by the reviewer. | CHECK | - | NOT A FAULT |
| B04-171 | Markets > Chart > Market box and timeframe pills | The Chart tab does not follow the market chosen on Pair: after opening Gold on Pair the box still read `EURUSD` and every chart was EURUSD. | BROKEN | FREE | FIXED |
| B04-172 | Markets > Chart > Market box and timeframe pills | On 5m no forecast line is inside the scale, so the chart shows none, with no note. | BROKEN | FREE | FIXED |
| B04-173 | Markets > Chart > Market box and timeframe pills | On 4h and 1d the lines stack into overlapping tags. | LAYOUT | FREE | FIXED |
| B04-174 | Markets > Chart > Market box and timeframe pills | The 1h view's left 40% is empty (only 8 days of bars loaded). | LAYOUT | FREE | FIXED |
| B04-175 | Markets > Chart > Market box and timeframe pills | The chip reads `forming · opened HH:00 UTC`, not London time. | WORDING | FREE | FIXED |
| B04-176 | Markets > Chart > "Forecast lines · best per line" switch | `close up p50` and `high p50` print as one line on both markets (EURUSD 0.2130% vs 0.2134%, one method, one sigma); a median close on up-days equal to the median high excursion needs a check by the forecaster's owner. | CHECK | FREE | NOT A FAULT |
| B04-177 | Markets > Chart > "Forecast lines · best per line" switch | The switch's label never changes and its "on" look is a faint border; four presses changed no words. | BROKEN | FREE | FIXED |
| B04-178 | Markets > Chart > "Forecast lines · best per line" switch | The forecast date (29 Dec) is not on the chart. | MISSING | FREE | LABELLED |
| B04-179 | Markets > Chart > "Forecast lines · best per line" switch | Merged tags are long (`projected high · close up p75 · high p75`). | WORDING | FREE | FIXED |
| B04-180 | Markets > Chart > "Forecast lines · best per line" switch | The lines' record (how often p50/p75/p90 were reached over the last 60 sessions against the design rate) is not shown per market. | MISSING | FREE | WISH: The line record is on the range-coverage panel; per market here can wait. |
| B04-181 | Markets > Chart > "Releases" switch | The switch is on by default but shows nothing, and turning it off and on changes nothing; the chart never says "no high-impact releases in view". | MISSING | FREE | BUILT already (31 Dec check) |
| B04-182 | Markets > Chart > "Releases" switch | Upcoming releases are not drawn as future markers on the time axis (`FOMC minutes 30 Dec 19:00`). | MISSING | FREE | WISH: The next release is said in words; drawing future markers is chart work. |
| B04-183 | Markets > Chart > "Session opens" switch; Pair; River | Two definitions of the London open: Chart marks `The London 08:00 open`; the Pair page defines London as 07:00-12:00 and River labels LONDON from about 07:00. | CONTRADICTION | FREE | FIXED (seen 31 Dec) |
| B04-184 | Markets > Chart > "Session opens" switch | `the New York 09:30 cash open` is New York time, unstated. | WORDING | FREE | FIXED (seen 31 Dec) |
| B04-185 | Markets > Chart > "Line reached" switch | When no line has been reached the chart shows nothing and does not say "no line reached yet today". | MISSING | FREE | BUILT already (31 Dec check) |
| B04-186 | Markets > Chart > "Session range" switch | "Session" here means the day since 00:00 London, a third use of the word; call it "Today's range". | WORDING | FREE | FIXED (seen 31 Dec) |
| B04-187 | Markets > Chart > "Session range" switch | Yesterday's high/low and the week open (which the Pair ladder has) cannot be drawn. | MISSING | FREE | WISH: Extra chart lines; the Pair levels already list them. |
| B04-188 | Markets > Chart > "Option walls" switch (EURUSD) | Pair says `call wall 1.07155 · put wall 1.06655`; the chart labels the 1.0715 line `Put wall 1.07153`, shows `Put wall 1.06653` and on 1d `Put wall 1.09153`, and no call wall. | CONTRADICTION | FREE | FIXED (seen 31 Dec) |
| B04-189 | Markets > Chart > "Option walls" switch (Gold) | Pair says `call wall 3786.69 · put wall 3586.69`; the chart puts both `Call wall 3587.03` and `Put wall 3587.03` at the put wall's price, plus `Put wall 3687.03` on 1d. | CONTRADICTION | FREE | FIXED (seen 31 Dec) |
| B04-190 | Markets > Chart > "Option walls" switch | Pair says `the sign changes at 1.0994` (EURUSD) and `3633.3` (Gold); the chart says `Gamma flip 1.07391`, and for Gold offers two flips, `3620.45` and `3643.51`, neither equal to 3633.3. | CONTRADICTION | FREE | FIXED (seen 31 Dec) |
| B04-191 | Markets > Chart > "Option walls" switch | No expiry, date or book is stated on the chart for any option line. | MISSING | FREE | BUILT already (31 Dec check) |
| B04-192 | Markets > Chart > "Option walls" switch | Duplicate tags overlap. | LAYOUT | FREE | LATER: does not change the morning read |
| B04-193 | Markets > Chart > "Practice" account | The rules paragraph is small grey text. | LAYOUT | FREE | LATER: does not change the morning read |
| B04-194 | Markets > Chart > "Practice" account | There is no one-click "stop at the next ladder level, target at the one after" using the Pair ladder. | MISSING | FREE | WISH: A practice-account tool, not market reading. |
| B04-195 | Markets > Chart > "Practice" account | There is no running record by market. | MISSING | FREE | WISH: A practice-account tool, not market reading. |
| B04-196 | Markets > Chart > "Practice" account | Buy, Sell and Reset were not pressed by the reviewer. | CHECK | - | NOTE: about what the review covered, not a fault |
| B04-197 | Markets > Chart > footer text | The footer says candles are `in London time` while the chip above says UTC. | CONTRADICTION | FREE | FIXED (seen 31 Dec) |
| B04-198 | Markets > Chart > footer text | The footer is a narrow column under a wide chart. | LAYOUT | FREE | LATER: does not change the morning read |
| B04-199 | Markets > Chart | Chart switches were captured one at a time on EURUSD only; Gold was seen with forecast lines alone and with all switches on. | CHECK | - | NOTE: about what the review covered, not a fault |
| B04-200 | Markets > River > controls | The view buttons (Live, From 07:00, Book, Scorecard, Tree) look the same pressed or not, so the current view cannot be read from the bar. | BROKEN | FREE | FIXED (seen 31 Dec) |
| B04-201 | Markets > River > controls | Tree pressed while Scorecard (or Book) is showing changes nothing on screen. | BROKEN | FREE | FIXED (seen 31 Dec) |
| B04-202 | Markets > River > controls | The Levels example (`e.g. 1.0850, 1.0900`) stays the same on Gold. | WORDING | FREE | FIXED (seen 31 Dec) |
| B04-203 | Markets > River > controls (Gold) | Gold's history ends `2026-12-11`, 18 days back (stated in the picker). | STALE | FREE | LABELLED (seen 31 Dec) |
| B04-204 | Markets > River > controls | The Levels box is not pre-filled with the market's next level above and below from the Pair ladder. | MISSING | FREE | WISH: Pre-filling a box is a convenience. |
| B04-205 | Markets > River > controls | The picker lists 42 markets while Pair lists 53 and Chart 51. | CHECK | FREE | NOT A FAULT: it lists only the markets with a past-session library |
| B04-206 | Markets > River > Live (Gold) | `symmetric by design: how far, never which way` is printed under a Gold chart whose words say the cloud is tilted `51.1%` to `the heavier side`, and the side is never named. | CONTRADICTION | FREE | FIXED (seen 31 Dec) |
| B04-207 | Markets > River > Live; Pair | `11.8 hours of the London session are left` uses London session to mean the day to 22:00; the Pair page's London session is 07:00-12:00. | CONTRADICTION | FREE | FIXED (seen 31 Dec) |
| B04-208 | Markets > River > Live; Pair > Level ladder | River's band is for the close and the Pair ladder's p90 lines are for the day's high and low; nothing on either page says how they relate. | MISSING | FREE | BUILT already (31 Dec check) |
| B04-209 | Markets > River > Live | With Tree on, the thick branching trunks cover the fan and today's line. | LAYOUT | FREE | LATER: does not change the morning read |
| B04-210 | Markets > River > Live | The y-axis has four labels and the band shares are named only in a grey caption. | LAYOUT | FREE | FIXED (seen 31 Dec) |
| B04-211 | Markets > River > Live | The river's close band is not quoted on the Pair page. | MOVE | FREE | WISH: One more band on Pair; the sheet already gives today's range. |
| B04-212 | Markets > River > Live | The Pair ladder levels are not drawn on the river by default. | MISSING | FREE | WISH: Drawing the levels by default is chart polish. |
| B04-213 | Markets > River > Levels box result | The words under the chart do not mention the typed levels. | MISSING | FREE | BUILT already (31 Dec check) |
| B04-214 | Markets > River > Levels box result | The `not yet calibrated` status is not repeated on the level tags (`reached from now in 37% of sessions`). | MISSING | FREE | BUILT already (31 Dec check) |
| B04-215 | Markets > River > Levels box result | The most decision-useful output in the slice is buried behind a blank text box on the seventh pill; it should be the right-hand column of the Pair ladder. | MOVE | FREE | BUILT already (31 Dec check) |
| B04-216 | Markets > River > Levels box result | The Levels box was tested on EURUSD only. | CHECK | - | NOTE: about what the review covered, not a fault |
| B04-217 | Markets > River > From 07:00 | The "most typical" session differs between Live and From 07:00 (`2025-05-26` vs `2019-07-04`), which makes "the line" look arbitrary. | MISLEADING | FREE | LATER: does not change the morning read |
| B04-218 | Markets > River > From 07:00 | There is no one sentence scoring the day so far ("inside the 50% band all morning"). | MISSING | FREE | WISH: A nice sentence, but the sheet already says how much of the day is used. |
| B04-219 | Markets > River > Book; Pair (NQ) | Book lists `LONG NAS100` as an open swing-book trade while the Nasdaq Pair page says `FLAT / NO CALL` and that the call is the swing book and asset bias; a reader cannot tell whether the desk is long Nasdaq. | CONTRADICTION | FREE | FIXED |
| B04-220 | Markets > River > Book | Names differ from the rest of the terminal: `NAS100`, `US500`, `DE40` here; `NQ`, `SPX500`, `DE30` on Pair and Chart. | WORDING | FREE | FIXED (seen 31 Dec) |
| B04-221 | Markets > River > Book | `effective 1520` exceeds the `1,451 shared past sessions` it is drawn from. | WRONG | FREE | FIXED (seen 31 Dec) |
| B04-222 | Markets > River > Book | The view ignores the market picker (same on EURUSD and Gold) and the bar does not signal it. | MISLEADING | FREE | FIXED (seen 31 Dec) |
| B04-223 | Markets > River > Book | `At least one stop is reached in 1% of them, two or more in 1%`: the two shares read the same. | CHECK | FREE | LATER: does not change the morning read |
| B04-224 | Markets > River > Book | It is a portfolio view on the wrong tab; it belongs with Correlations & hedges or the Record / book pages, linked from here. | MOVE | FREE | WISH: Moving a book view changes nothing for the morning. |
| B04-225 | Markets > River > Book | Six trades are hidden behind `+ 6 more` with no fold to open them. | MISSING | FREE | BUILT already (31 Dec check) |
| B04-226 | Markets > River > Book | Each trade's entry, stop and R so far are not shown. | MISSING | FREE | BUILT already (31 Dec check) |
| B04-227 | Markets > River > Book | The title does not say whose book this is (the published swing book). | MISSING | FREE | FIXED |
| B04-228 | Markets > River > Scorecard | It shows a repo path (`forge/MULTIVERSE_ENGINE_PREREG.md`) and `prereg Q5`. | WORDING | FREE | FIXED (seen 31 Dec) |
| B04-229 | Markets > River > Scorecard | The Q2 tile title overlaps a `100%` bar label. | LAYOUT | FREE | LATER: does not change the morning read |
| B04-230 | Markets > River > Scorecard | Charts have no axis titles beyond end labels. | MISSING | FREE | WISH: Axis titles are polish on a scoring view. |
| B04-231 | Markets > River > Scorecard | The scorecard is undated. | MISSING | FREE | BUILT already (31 Dec check) |
| B04-232 | Markets > River > Scorecard | A one-line version (`3 of 4 checks passed; live record 10 of 60`) is not on the Live view. | MISSING | FREE | WISH: The score line on Live is an extra; the status is already said. |
| B04-233 | Markets > River > Scorecard | The date Q5 completes at the current pace is not shown. | MISSING | FREE | BUILT already (31 Dec check) |
| B04-234 | Markets > River > Tree switch | No pressed state is visible. | BROKEN | FREE | FIXED (seen 31 Dec) |
| B04-235 | Markets > River > Tree switch | No clock time, level or share of paths is labelled on the forks. | MISSING | FREE | WISH: Labels on the tree view are specialist polish. |
| B04-236 | Markets > River > Tree switch | It hides the bands and today's path; it should default off. | LAYOUT | FREE | FIXED |
| B04-237 | Markets > River > footer status line; Scorecard | `not yet shown to be calibrated` sits beside the Scorecard's `Q3 coverage: PASS`; both are true (history vs live) but read as a contradiction. | MISLEADING | FREE | FIXED |
| B04-238 | Markets > River | "Full page" was not pressed, and Tree was not seen both on and off for each market. | CHECK | - | NOT A FAULT |
| B04-239 | Markets > Pair, Chart, River | There is no one agreed set of levels: one ladder and one option-level set with one name per line across the three tabs. | MISSING | FREE | FIXED |

## fr05 Markets > Correlations & hedges, Insight

| ID | Where | Issue | Kind | Data | Status |
|---|---|---|---|---|---|
| B05-001 | Markets > Correlations & hedges > Header card; Insight > Cross-asset | Today's part-day is in every 20/60/120-day figure (`through 2026-12-29 (that day so far)`), so they move in the day and differ from Insight > Cross-asset (close of 28 Dec): EUR/USD v USD/JPY 20-day `−0.62` here, `−.59` there; Gold v Nasdaq `+0.31` / `.30`; 120-day `+0.36` / `.38`. | CONTRADICTION | FREE | FIXED |
| B05-002 | Markets > Correlations & hedges > Header card | On first open it sat on `Loading the correlation panel…` for more than 9 s (about 30 s under load). | BROKEN | FREE | NOT A FAULT |
| B05-003 | Markets > Correlations & hedges > Header card | The tab is not marked tested or untested on the header. | MISSING | FREE | LABELLED |
| B05-004 | Markets > Correlations & hedges > Header card | `The web of today's published calls is on Analytics` points away with no link. | MISSING | FREE | FIXED |
| B05-005 | Markets > Correlations & hedges > Header card | There is no one-line "what is different today" under the title (the six pairs that changed by more than luck). | MISSING | FREE | FIXED |
| B05-006 | Markets > Correlations & hedges > Matrix > Correlation matrix | Cells are shown ×100 (`90`) with no sign legend, while the hover gives `+0.90`. | WORDING | FREE | FIXED |
| B05-007 | Markets > Correlations & hedges > Matrix > Correlation matrix | The evidence chips (`UNDERPOWERED`, `BASE RATE`) are cut off with `…`. | WORDING | FREE | FIXED |
| B05-008 | Markets > Correlations & hedges > Matrix > Correlation matrix | In the Key and Currencies sets the map fills under half the card and the right half is empty. | LAYOUT | FREE | FIXED |
| B05-009 | Markets > Correlations & hedges > Matrix > Correlation matrix | In the All set the grid is 26×26 with 9 px text. | LAYOUT | FREE | FIXED |
| B05-010 | Markets > Correlations & hedges > Matrix; Insight > Cross-asset | The matrix duplicates Insight > Cross-asset's correlation matrix (different basket, slightly different numbers); merge into one matrix with a "Cross-asset" set. | MOVE | FREE | NOT NEEDED: Merging two matrices adds no new understanding. |
| B05-011 | Markets > Correlations & hedges > Matrix > Correlation matrix | There is no cluster read (how many independent bets are on screen and which markets form each). | MISSING | FREE | BUILT already (31 Dec check) |
| B05-012 | Markets > Correlations & hedges > Matrix > Correlation matrix | The Key set has no yields row (US 2y/10y) or VIX, as Cross-asset has. | MISSING | FREE | WISH: Yields and VIX in the key set are already in Cross-asset. |
| B05-013 | Markets > Correlations & hedges > Matrix > Changed most vs 120d | `USD/JPY · Silver −0.15 → +0.07 WEAKENING` reads oddly: the sign changed but it is under the 0.2 bar for "flipped". | MISLEADING | FREE | FIXED |
| B05-014 | Markets > Correlations & hedges > Matrix > Changed most vs 120d | On the 120-day map the card silently compares the 20-day instead (only its right-hand caption says so). | MISLEADING | FREE | FIXED |
| B05-015 | Markets > Correlations & hedges > Matrix > Changed most vs 120d; Insight > Cross-asset | It does the same job as Cross-asset's "The biggest changes" (20 v 120 sessions there); keep one "what changed" card. | MOVE | FREE | NOT NEEDED: Merging two change cards adds no new understanding. |
| B05-016 | Markets > Correlations & hedges > Matrix > Changed most vs 120d | There is no plain-reading sentence on top ("the yen has started trading with equities"). | MISSING | FREE | FIXED |
| B05-017 | Markets > Correlations & hedges > Matrix > At an extreme for the pair | The card always uses the 60-day whatever window pill is pressed (the caption says so, the pills do not). | MISLEADING | FREE | FIXED |
| B05-018 | Markets > Correlations & hedges > Matrix > At an extreme for the pair | It does not say how many pairs are outside their range and how many are expected (as the sister card does). | MISSING | FREE | FIXED |
| B05-019 | Markets > Correlations & hedges > Matrix > At an extreme for the pair | It could merge with "Changed most" as one "what moved" card with two tabs. | MOVE | FREE | NOT NEEDED: Merging two cards into tabs adds no new understanding. |
| B05-020 | Markets > Correlations & hedges > Rolling | A chip reads `VALIDATED · UNCONFIRMED · A TRAILING LEG CORRELATION IS…`: truncated, and "validated · unconfirmed" in one chip reads as a contradiction. | WORDING | FREE | FIXED |
| B05-021 | Markets > Correlations & hedges > Rolling | The last x-axis label is clipped (`2026-1`). | LAYOUT | FREE | FIXED |
| B05-022 | Markets > Correlations & hedges > Rolling | The chart has no legend (colours are explained only in the note and the tile titles). | MISSING | FREE | FIXED |
| B05-023 | Markets > Correlations & hedges > Rolling | The 3Y trend shading is a barcode of thin stripes. | LAYOUT | FREE | FIXED |
| B05-024 | Markets > Correlations & hedges > Rolling | The dates of the last sign flips are not marked and "last flipped N sessions ago" is not stated. | MISSING | FREE | WISH: Flip dates are a detail of one chart. |
| B05-025 | Markets > Correlations & hedges > Factors; Insight > Gold | Gold's dollar beta is `−1.80` here (60-day), `−2.21` (120-day) and `−2.3% per 1%` on Insight > Gold (224 sessions): three figures for one idea. | CONTRADICTION | FREE | LABELLED |
| B05-026 | Markets > Correlations & hedges > Factors | `Nasdaq RATES +2.10%` for a 10bp rise in the 2-year is a one-factor beta from a period when yields and stocks rose together; the tile does not warn it is not a causal sensitivity. | MISLEADING | FREE | FIXED |
| B05-027 | Markets > Correlations & hedges > Factors | `RATES −0.12%` carries a unit the other rows do not. | WORDING | FREE | FIXED |
| B05-028 | Markets > Correlations & hedges > Factors | Russell 2000's chip wraps and makes its tile taller. | LAYOUT | FREE | FIXED |
| B05-029 | Markets > Correlations & hedges > Factors | The beta sparklines have no scale. | MISSING | FREE | LABELLED |
| B05-030 | Markets > Correlations & hedges > Factors; Insight > Gold | The gold tile overlaps Insight > Gold "How much the dollar and real yields explain"; link them and use one window. | MOVE | FREE | BUILT already (31 Dec check) |
| B05-031 | Markets > Correlations & hedges > Factors | There is no multi-factor fit (all four at once) beside the one-at-a-time betas, though DXY and rates are themselves correlated. | MISSING | FREE | WISH: A joint fit is new analysis. |
| B05-032 | Markets > Correlations & hedges > Factors | There is no US 10-year real yield factor for gold. | MISSING | FREE | WISH: The Gold board already uses the real yield; adding it here can wait. |
| B05-033 | Markets > Correlations & hedges > Factors | Rate gaps for EUR, GBP, JPY are not a factor; only the US 2-year is used, so what drives each currency against the dollar is not answered. | MISSING | FREE | WISH: Pair and Rates already set each currency against its gap; a factor version is new analysis. |
| B05-034 | Markets > Correlations & hedges > Hedges > Today · hedge for one session | The card says `it fills in here on its own` but never does: it still read `The session panel builds when this view is first opened…` after 150 s and 200 s, and filled the instant any control was pressed. | BROKEN | FREE | FIXED |
| B05-035 | Markets > Correlations & hedges > Hedges > Today · hedge for one session | The cost of the hedge (the spread of the hedge leg, in the same units as "held up") is not shown. | MISSING | FREE | WISH: Hedge cost needs spread data. |
| B05-036 | Markets > Correlations & hedges > Hedges > Hedge finder | The window pills keep whatever was last pressed on Factors (the reviewer arrived on 120-day without choosing it). | BROKEN | FREE | FIXED |
| B05-037 | Markets > Correlations & hedges > Hedges > Hedge finder | Six small figures per row in two lines is a lot; `held 100%` on every row adds nothing. | LAYOUT | FREE | FIXED |
| B05-038 | Markets > Correlations & hedges > Hedges > Hedge finder | Some rows have no carry: `carry: no ZAR rate`, `carry: no CNH rate`. | MISSING | FREE | WISH: Needs policy rates for two more currencies. |
| B05-039 | Markets > Correlations & hedges > Hedges > Hedge finder | There is no one-line recommendation in words at the top ("the cleanest offset for long EUR/USD has been short GBP/USD at 0.94 units"). | MISSING | FREE | FIXED |
| B05-040 | Markets > Correlations & hedges > Hedges > Book hedge | Grammar: `None of the 1 published call is on a currency pair`. | WORDING | FREE | FIXED |
| B05-041 | Markets > Correlations & hedges > Hedges > Book hedge | The chips `VALIDATED` and `UNDERPOWERED` are shown though there is nothing on the card. | MISLEADING | FREE | FIXED |
| B05-042 | Markets > Correlations & hedges > Hedges > Book hedge | A half-width card with two lines when empty; fold it into the finder when empty. | LAYOUT | FREE | FIXED |
| B05-043 | Markets > Correlations & hedges > Hedges > Book hedge | When the only call is a metal (Silver), it does not show the metal's own hedge row and sends the reader back. | MISSING | FREE | WISH: A corner case of the hedge tool. |
| B05-044 | Markets > Correlations & hedges > Regimes | It does not say which regime we are in today, nor print today's correlation beside the regime's, so the table cannot be read against the present. | MISSING | FREE | FIXED |
| B05-045 | Markets > Correlations & hedges > Regimes | The EUR/USD-trend note calls it `the old page's regime`. | WORDING | FREE | FIXED |
| B05-046 | Markets > Correlations & hedges > Admin (folded) | `5 years of OANDA H4 bars` contradicts the header's `780 days` and the Regimes note (three years). | CONTRADICTION | FREE | FIXED |
| B05-047 | Markets > Correlations & hedges > Admin (folded) | `worker thread` is machine wording. | WORDING | FREE | FIXED |
| B05-048 | Markets > Insight > Board pills and intro | Twelve equal pills wrap to two rows in build order, not morning order; group them as Today / Themes / Background. | LAYOUT | FREE | FIXED |
| B05-049 | Markets > Insight > Board pills and intro | Nothing says which boards changed since yesterday (no "N hot" count on a pill, no "since yesterday" marker on any board). | MISSING | FREE | WISH: Needs stored snapshots to mark what changed. |
| B05-050 | Markets > Insight > Unusual now > Head, chance line and sky map | `9 of 257 readings are hot` against 8 hot series (`2 separate stories, not 8`) is right but takes a second read. | WORDING | FREE | FIXED |
| B05-051 | Markets > Insight > Unusual now > Head, chance line and sky map | The sky strip of 77 cells has no labels and reads as decoration until hovered. | LAYOUT | FREE | LABELLED |
| B05-052 | Markets > Insight > Unusual now > Head, chance line and sky map | The two stories are not named as headlines above the list ("implied vol collapsed", "long yields at six-year highs"). | MISSING | FREE | FIXED |
| B05-053 | Markets > Insight > Unusual now > Ranked list and open row | `sits at the bottom 0.6% of its own 6.0 years` beside `99th` is confusing: the 99th is how extreme, not where; the right-hand figure is not labelled "how unusual". | MISLEADING | FREE | FIXED |
| B05-054 | Markets > Insight > Unusual now; Gold | The DXY reads `top 10.8% of its own 6.0 years` here and `89th percentile of its own 6.2 years` on Gold. | CONTRADICTION | FREE | FIXED |
| B05-055 | Markets > Insight > Unusual now > Ranked list and open row | Rows dated 24 Dec (FTSE, HY spread) are not marked on the row (Cross-asset marks them `TO 12-24`). | STALE | FREE | FIXED |
| B05-056 | Markets > Insight > Unusual now > Ranked list and open row | After a filter or an opened row the sparkline's end dot detaches from its line. | BROKEN | FREE | FIXED |
| B05-057 | Markets > Insight > Cross-asset > Moves across markets; Risk flags | USD/JPY over 5 sessions is `+0.59%` here while Risk flags prints `USD/JPY +0.1% / 5 obs` for the yen light. | CONTRADICTION | FREE | LABELLED |
| B05-058 | Markets > Insight > Cross-asset > Moves across markets | There is no "since 00:00 London" live column, so the board is not about this morning. | MISSING | FREE | WISH: World and Monitor already show the live move. |
| B05-059 | Markets > Insight > Cross-asset > Moves across markets | It overlaps the Assets / Monitor price boards. | MOVE | - | NOT NEEDED: The overlap costs nothing and trimming it teaches nothing. |
| B05-060 | Markets > Insight > Cross-asset > How markets have been moving together; Spreads & ratios | S&P against the 10-year yield is `.40` (20 sessions) and `.10` (120) here; Spreads & ratios gives `0.41` on a 60-session window that its row does not state. | CONTRADICTION | FREE | LABELLED |
| B05-061 | Markets > Insight > Cross-asset > How markets have been moving together | DXY·EURUSD `−.99` v `−.97` is ringed as a change "beyond noise": a trivial ring. | MISLEADING | FREE | FIXED |
| B05-062 | Markets > Insight > Cross-asset > How markets have been moving together | There is no one-sentence read ("oil has started moving with equities; everything else is as it was"). | MISSING | FREE | FIXED |
| B05-063 | Markets > Insight > Cross-asset > Replay | `5 is usual over these sessions` here against `the usual count was 7` on the board (different spans). | CONTRADICTION | FREE | LABELLED |
| B05-064 | Markets > Insight > Cross-asset > Replay | The axis says `DXYICE` where the board says `DXY`. | WORDING | FREE | FIXED |
| B05-065 | Markets > Insight > Cross-asset > Replay | The ringed-count caption is clipped at the right edge. | LAYOUT | FREE | FIXED |
| B05-066 | Markets > Insight > Cross-asset > Replay | Cells carry no numbers. | MISSING | FREE | WISH: Numbers in the replay cells are polish. |
| B05-067 | Markets > Insight > Sector rotation > Map | The tails are a tangle that runs off the top of the plot and hides the dots. | LAYOUT | FREE | FIXED |
| B05-068 | Markets > Insight > Sector rotation > Map | The `XLI` and `XLRE` labels overlap. | LAYOUT | FREE | FIXED |
| B05-069 | Markets > Insight > Sector rotation > Map | The card stops at 930 px wide with the rest empty. | LAYOUT | FREE | FIXED |
| B05-070 | Markets > Insight > Sector rotation > Map | It is background for an FX and macro trader; fold it below the table or move it to an Equities group. | MOVE | FREE | WISH: A move for background material. |
| B05-071 | Markets > Insight > Sector rotation > Table | `Weakening` for a sector up 2.2% in five sessions needs the word "relative". | WORDING | FREE | FIXED |
| B05-072 | Markets > Insight > Sector rotation > Table | There is no single cyclicals-v-defensives number on top. | MISSING | FREE | FIXED |
| B05-073 | Markets > Insight > Currency matrix (pointer) | A live figure with no time on it: `weakest JPY −0.7×` (it read `−1.5×` forty minutes earlier). | MISSING | FREE | FIXED |
| B05-074 | Markets > Insight > Currency matrix (pointer) | A whole pill holds one line; fold the line into the Insight intro (dropping the pill needs the owner's yes). | MOVE | FREE | NOT NEEDED: Dropping a pill needs the owner's yes, and it adds no understanding. |
| B05-075 | Markets > Insight > Gold > Summary and four cards | `GVZ 26.65, well above the 23.8 gold has actually realised` and then `higher than on 43% of past days` (lower than usual) pull against each other in one paragraph. | MISLEADING | FREE | FIXED |
| B05-076 | Markets > Insight > Gold; Unusual now | GVZ is `91st percentile` here and ranked `82nd` on Unusual (a different, two-sided measure under the same word). | CONTRADICTION | FREE | LABELLED |
| B05-077 | Markets > Insight > Gold > Summary and four cards | The charts are "last 120 sessions" but only the hover says so. | MISSING | FREE | FIXED |
| B05-078 | Markets > Insight > Gold; Level engine | Gold is `3594.4` (close) on the Gold board and `3607.7` (live) in the Level engine on the same tab, undifferentiated to a quick reader. | MISLEADING | FREE | LABELLED |
| B05-079 | Markets > Insight > Gold > Summary and four cards | The board belongs with the Gold market page as well. | MOVE | FREE | WISH: Showing the Gold board on the Gold page can wait; it is one click away. |
| B05-080 | Markets > Insight > Gold > Summary and four cards | There is no twin-axis chart of gold against the real yield. | MISSING | FREE | WISH: A new chart; the relation is said in words. |
| B05-081 | Markets > Insight > Gold > Summary and four cards | The central-bank and Asia demand line is absent. | MISSING | FREE | WISH: Needs central-bank and Asia demand data. |
| B05-082 | Markets > Insight > Gold > How much the dollar and real yields explain | Full-width card with text in the left half only. | LAYOUT | FREE | FIXED |
| B05-083 | Markets > Insight > Gold > How much the dollar and real yields explain | There is no small bar of actual, explained, residual and error band. | MISSING | FREE | WISH: A drawing of figures already printed. |
| B05-084 | Markets > Insight > Gold > Speculative positioning (CFTC) | The CFTC now publishes twice a week; the card (`Report of 2026-12-21, 8 days ago`) does not say which report type. | MISSING | FREE | FIXED |
| B05-085 | Markets > Insight > Gold > Speculative positioning (CFTC) | `Neutral` breaks as `Neutra / l`. | LAYOUT | FREE | FIXED |
| B05-086 | Markets > Insight > Gold > Speculative positioning (CFTC) | The card is 760 px tall with four lines in it. | LAYOUT | FREE | FIXED |
| B05-087 | Markets > Insight > Gold > Speculative positioning (CFTC) | It duplicates Options > Positioning. | MOVE | - | NOT NEEDED: It is a small repeat; removing it adds nothing. |
| B05-088 | Markets > Insight > Gold > Gold ETF holdings (GLD + IAU) | The stored series has no rows between 15 Dec and 28 Dec, so `5 DAYS` starts on 9 Dec (19 calendar days) and `20 DAYS` on 17 Nov (28 trading days): the labels count stored rows, not days. | WRONG | FREE | FIXED |
| B05-089 | Markets > Insight > Gold > Gold ETF holdings (GLD + IAU) | On the 1-day row the tonnes fell (GLD `−0.6 t`, total `−0.07%`) while `without gold's own move` says `+1.10%`, which reads as an inflow of about $1.9bn; the card's own check did not catch it. | WRONG | FREE | FIXED |
| B05-090 | Markets > Insight > Gold > Gold ETF holdings (GLD + IAU) | The data source gives the 5- and 20-day changes as empty; the card computes them anyway. | WRONG | FREE | FIXED |
| B05-091 | Markets > Insight > Gold > Gold ETF holdings (GLD + IAU) | Eight business days of captures are missing; the card says `23 days held` but not that there is a hole. | STALE | FREE | FIXED |
| B05-092 | Markets > Insight > Gold > Gold ETF holdings (GLD + IAU) | In a 330 px column `$175.1b / n` and `1,0 / 36. / 4` break across lines while two thirds of the row is empty. | LAYOUT | FREE | FIXED |
| B05-093 | Markets > Insight > Gold > Gold ETF holdings (GLD + IAU) | It should lead with tonnes only and chart GLD tonnes for a year (SPDR publishes the whole history free), dropping the dollar rows until the capture has no gaps. | MISSING | FREE | FIXED |
| B05-094 | Markets > Insight > Level engine > Inputs and "Other levels" ladder (EOW) | The week ladder shows chances measured from Monday's open, counting touches already made, as today's chance from here: 1σ above (1.07082) `>99%`, 1.5σ above 67%, 2σ above 52%, against 1σ below 33%; the same card gives the nearer 1.06896 only `75%` "from now to Friday's close". | WRONG | FREE | FIXED |
| B05-095 | Markets > Insight > Level engine > Inputs and "Other levels" ladder | `n/a` at 0.25σ means already inside today's range; it does not say so. | WORDING | FREE | FIXED |
| B05-096 | Markets > Insight > Level engine | The most tradeable thing on Insight is the sixth pill; it belongs on the Pair page. | MOVE | FREE | BUILT already (31 Dec check) |
| B05-097 | Markets > Insight > Level engine > Inputs and "Other levels" ladder | The day's forecast lines (p50/p75/p90) are not on the ladder as named rows, and there is no price strip showing the levels against today's range. | MISSING | FREE | NOT NEEDED: The morning sheet beside it already lists the forecast lines. |
| B05-098 | Markets > Insight > Level engine > Reach | Four paragraphs of method sit under the table (`Brier skill +1.7% [+1.1, +2.2]`, `Phase 2`, `03/07/10/13/16 London checkpoints`); fold them. | LAYOUT | FREE | FIXED |
| B05-099 | Markets > Insight > Level engine > Reach | Code names on every chip: `level-p2-reach`, `ladder-calibration`, `horizon-reversion`. | WORDING | FREE | FIXED |
| B05-100 | Markets > Insight > Level engine > Race (EOW) | The EOW race inherits the week fault (`66% / 33% / <1%`, "neither by then <1%"). | WRONG | FREE | NOT A FAULT |
| B05-101 | Markets > Insight > Level engine > Race | The chip `NULL level-p2-race` beside a table of odds needs a plain line ("a fitted model did no better than the simple walk shown"). | WORDING | FREE | FIXED |
| B05-102 | Markets > Insight > Level engine > Race | The column header is cut (`CHANC`); the card is 330 px wide. | LAYOUT | FREE | FIXED |
| B05-103 | Markets > Insight > Level engine > Race | The break-even win rate for the chosen target and stop is not printed. | MISSING | FREE | WISH: A trade-sizing figure, not morning reading. |
| B05-104 | Markets > Insight > Level engine > On the way | Both number columns are cut off the screen; the card shows only the row labels (63% / 67%, 37% / 50%, 8% / 33% exist only in the page text). | BROKEN | FREE | FIXED |
| B05-105 | Markets > Insight > Level engine > On the way | Three long method paragraphs with code names (`drawdown-forecast-error-fx`, `drawdown-forecast-error-idx`, `vol-layer-stops-confirm-skill`) sit in a 330 px column with half the page width empty; Race and On-the-way should be two half-width cards. | LAYOUT | FREE | FIXED |
| B05-106 | Markets > Insight > Level engine > Reaction | The same level is printed as `1.06896` and `1.068965` on one card. | WORDING | FREE | FIXED |
| B05-107 | Markets > Insight > Level engine > Reaction | Code names again: `exhaustion-v2-lockbox`, `level-context-engine`, `level-near-miss-entry`, `live-range-line-race`. | WORDING | FREE | FIXED |
| B05-108 | Markets > Insight > Unusual now; Level engine | Neither board flags when a major release falls inside the horizon; nothing in the slice knows today's calendar. | MISSING | FREE | WISH: The next release is on the same Pair page; joining it to the engine can wait. |
| B05-109 | Markets > Insight > Risk flags > Flag with a validated range finding | `state: CALM` here while the page header chip says `RISK: RISK-ON R +1.00`: two state words in view at once. | CONTRADICTION | FREE | LABELLED |
| B05-110 | Markets > Insight > Risk flags; Spreads & ratios | `VIX/VIX3M 0.85` here, `0.845` on Spreads. | CONTRADICTION | FREE | FIXED |
| B05-111 | Markets > Insight > Risk flags > Flag with a validated range finding | Machine text: `re-run 2026-11-28 after DATA_SPEC §5 #14 (per-firing bootstrap) with the bundle cut at the lockbox`. | WORDING | FREE | FIXED |
| B05-112 | Markets > Insight > Risk flags > Flag with a validated range finding | Full-width card with text in the left half only. | LAYOUT | FREE | FIXED |
| B05-113 | Markets > Insight > Risk flags | This is a Today / Risk item; on Insight it is the seventh pill. Keep a pointer here. | MOVE | FREE | NOT NEEDED: Moving the flags would lengthen Today, which already carries the risk line. |
| B05-114 | Markets > Insight > Risk flags > Flag with a validated range finding | There is no gauge of how far the reading is from the trigger (0.85 against 1.00). | MISSING | FREE | BUILT already (31 Dec check) |
| B05-115 | Markets > Insight > Risk flags > Other lights | `VIX 15.4` here against `15.43` elsewhere (rounding). | CONTRADICTION | FREE | FIXED |
| B05-116 | Markets > Insight > Risk flags > Other lights | Machine text: `5 obs`, `O1, pre-registered`, `last computed 2026-12-29T09:47:28.288Z`. | WORDING | FREE | FIXED |
| B05-117 | Markets > Insight > Risk flags > Other lights | On the SPY v TLT card the `off` chip breaks into `o / f / f`. | LAYOUT | FREE | FIXED |
| B05-118 | Markets > Insight > Risk flags > Other lights | Funding (SOFR minus IORB, 97th percentile on Spreads) is not among the lights though it is the most stretched plumbing figure in the slice. | MISSING | FREE | NOT NEEDED: The stress line at the top already names dollar funding (desk-terminal.html:1098). |
| B05-119 | Markets > Insight > Risk flags > The lights over time | `0 of 5 readable` and `3 of the six` in one sentence. | WORDING | FREE | FIXED |
| B05-120 | Markets > Insight > Risk flags > The lights over time | The VIX-level ribbon is red to about 30 Nov, while VIX 15.43 after a −35.1% 20-day move puts the 27 Nov close near 23.8, under the 25 trigger; not confirmed (the ribbon is hourly), worth one check. | CHECK | FREE | NOT A FAULT |
| B05-121 | Markets > Insight > Risk flags > The lights over time | The S&P or VIX line is not drawn faintly behind the ribbons. | MISSING | FREE | WISH: A faint price line behind the ribbons is polish. |
| B05-122 | Markets > Insight > Bank credit > Heat strips | Called "heat strips" but they are line charts. | WORDING | FREE | FIXED |
| B05-123 | Markets > Insight > Bank credit > Heat strips | No strip has y-axis figures. | MISSING | FREE | FIXED |
| B05-124 | Markets > Insight > Bank credit > Heat strips | There are two CSV buttons in the header. | LAYOUT | FREE | FIXED |
| B05-125 | Markets > Insight > Bank credit | It is background (latest quarter 2026-Q2); put it last in the row or move it to Macro > Credit. | MOVE | FREE | BUILT already (31 Dec check) |
| B05-126 | Markets > Insight > Economies | Four tiles print two answers for one quantity: EUR inflation `3.6%… (the official print for the same month was 3.7%)`; GBP growth `+0.74%… (the official print was +0.6%)`; CHF `1.5%… (official 1.4%)`; NZD growth `+0.60%… (official +0.3%)`. | CONTRADICTION | FREE | FIXED |
| B05-127 | Markets > Insight > Economies | The headline sentence uses the non-official figure: `lowest in CHF (1.5%)` (official 1.4%). | WRONG | FREE | FIXED |
| B05-128 | Markets > Insight > Economies | "EUR" unemployment is Germany's `6.6%` (and growth is Germany's) though the site now holds euro-area labour. | WRONG | FREE | FIXED |
| B05-129 | Markets > Insight > Economies | NZD has no bank-statement chip. | MISSING | FREE | BUILT already (31 Dec check) |
| B05-130 | Markets > Insight > Economies | The bracketed apologies make four of the eight tiles text walls. | LAYOUT | FREE | FIXED |
| B05-131 | Markets > Insight > Economies; Macro > Economy | It duplicates Macro > Economy and admits it; show the official figures or become a pointer. | MOVE | FREE | BUILT already (31 Dec check) |
| B05-132 | Markets > Insight > Economies | The change since the last print is not shown (arrows are level against target, not trend). | MISSING | FREE | WISH: The drawer shows past prints; a change arrow on each cell can wait. |
| B05-133 | Markets > Insight > Spreads & ratios > Head and Stories now | The 2-year yield gaps against the US (the FX driver) are absent because the data holds only US yields; free to add (ECB, BoE, MoF daily curves). | MISSING | FREE | WISH: The gaps are on Rates and Pair; adding them to Spreads can wait. |
| B05-134 | Markets > Insight > Spreads & ratios > Ladder | Curve words contradict: `10-year minus fed funds +90bp it is flat`, but `10-year minus 3-month +70bp it is steep` and `30-year minus 10-year +40bp it is steep` (and +57bp "flat"); there is no one threshold table. | CONTRADICTION | FREE | FIXED |
| B05-135 | Markets > Insight > Spreads & ratios > Ladder | `AUD/JPY… investors are running to the haven. Today +0.4%` at the 84th percentile with the header on risk-on. | WRONG | FREE | FIXED |
| B05-136 | Markets > Insight > Spreads & ratios > Ladder | Two filter rows, a sort row and a how-to box push the first row 800 px down; move the how-to into a fold. | LAYOUT | FREE | FIXED |
| B05-137 | Markets > Insight > Spreads & ratios > Open row detail; Gold; Cross-asset | The real yield moved `+14bp over the last month` here against `+8.0bp over 20 sessions` on Gold and Cross-asset (different windows, near-identical words). | CONTRADICTION | FREE | FIXED |
| B05-138 | Markets > Insight > Spreads & ratios > Open row detail | Grammar: `a median stay of 1 sessions`. | WORDING | FREE | FIXED |
| B05-139 | Markets > Insight > Spreads & ratios > Open row detail | File paths shown to the reader: `MD files/MARKET_SENSE_TESTS.md#S5`, `forge/GLOBAL_READ_UNTESTED_DIRECTION_PREREG.md`, `forge/FUNDING_STRESS_RERUN_PREREG.md`, `MD files/PLUMBING.md#P1`. | WORDING | FREE | FIXED |
| B05-140 | Markets > Insight > Spreads & ratios > Open row detail | Zone labels and `median of the whole record` sit under the line. | LAYOUT | FREE | FIXED |
| B05-141 | Markets > Insight > Spreads & ratios > Open row detail | The breakeven label is cut at the right edge. | LAYOUT | FREE | FIXED |
| B05-142 | Markets > Insight > Spreads & ratios > Open row detail | The "last month" chart is a large empty box with two y labels in a bigger font. | LAYOUT | FREE | FIXED |
| B05-143 | Markets > Insight > Spreads & ratios > Compare | Series labels overlap the lines a little. | LAYOUT | FREE | FIXED |
| B05-144 | Markets > Insight > Spreads & ratios > Compare | The `⇄` button has no visible name or tooltip. | WORDING | FREE | FIXED |
| B05-145 | Markets > Insight > Spreads & ratios > The wall | The wall should be the default view in place of the ladder. | LAYOUT | FREE | FIXED |
| B05-146 | Markets > Insight > Spreads & ratios > Pick your own; Ladder | RSP / SPY is `44th percentile of its 3.0 years` in the picker and `22nd` of 6 years on the ladder; the picker's window does not default to the ladder's. | CONTRADICTION | FREE | FIXED |
| B05-147 | Markets > Insight > Spreads & ratios > Pick your own | `755 sessions` and `756 closes` on one card. | CONTRADICTION | FREE | FIXED |
| B05-148 | Markets > Insight > Spreads & ratios > Pick your own | `median of the whole record` collides with the value label. | LAYOUT | FREE | FIXED |
| B05-149 | Markets > Insight > Spreads & ratios > Two folds | Internal text shown: `plans/SPREADS_AND_RATIOS.md`, `UNVERIFIED for this repo`, `laptop-fed`. | WORDING | FREE | FIXED |
| B05-150 | Markets > Insight > Spreads & ratios > Two folds | The fold says `the 75-series bundle`; the board says 77. | CONTRADICTION | FREE | FIXED |
| B05-151 | Markets > Insight > Spreads & ratios > Two folds | The second fold (16 pairs that cannot be drawn) is reference and is not marked as such. | MOVE | FREE | LABELLED |
| B05-152 | Markets > Insight > Spreads & ratios > Two folds | Missing FX reads the fold itself lists: EUR/USD against the rate gap, the carry basket, NOK against Brent, CAD against oil, AUD against copper (free from OANDA and ECB). | MISSING | FREE | WISH: Several new spread lines; Pair already sets each pair against its gap. |
| B05-153 | Markets > Insight > Spreads & ratios > Two folds | Put / call is named as missing: free from Cboe daily files (to verify). | MISSING | FREE | WISH: Needs a new Cboe file. |
| B05-154 | Markets > Insight > Spreads & ratios > Two folds | Breadth (share of members above the 200-day) is named as missing: member-level breadth needs a paid feed or heavy collection. | MISSING | PAID LATER | WISH: Needs a paid feed. |
| B05-155 | Markets > Insight > Spreads & ratios > Two folds | Cross-currency basis history is missing: a few pounds a month via IBKR would give it. | MISSING | PAID LATER | WISH: Needs paid history. |
| B05-156 | Markets > Insight > Spreads & ratios > Two folds | Other pairs that cannot be drawn: HYG / LQD, IWM / SPY, KRE / SPY, EEM / SPY, US v Bund / JGB / gilt 10-year. | MISSING | FREE | WISH: Needs more price series. |
| B05-157 | Markets > Insight > Evidence week | 13,163 px of four-column text: 138 cards on a Markets tab. | LAYOUT | FREE | FIXED |
| B05-158 | Markets > Insight > Evidence week | Titles are code names: `RANGE-LADDER-PLACEBO-CONFIRM`, `SWING-LINES-TIMEFRAMES-SR`, `YIELD-GAP-SHOCK-BIDASK`. | WORDING | FREE | FIXED |
| B05-159 | Markets > Insight > Evidence week | Verdict chips break mid-word: `UNDERPOWE / RED`. | LAYOUT | FREE | FIXED |
| B05-160 | Markets > Insight > Evidence week | Card bodies are jargon: `MDE 0.42`, `Holm p 0.32`, `F5-h3`, `G1`. | WORDING | FREE | FIXED |
| B05-161 | Markets > Insight > Evidence week | It belongs on Record, not Markets; keep the headline and the two validated cards on Insight. | MOVE | FREE | BUILT already (31 Dec check) |
| B05-162 | Markets > Insight > Evidence week | It does not lead with VALIDATED or fold the nulls by theme ("11 tests of chart lines: nothing found"). | LAYOUT | FREE | FIXED |
| B05-163 | Markets > Insight > Evidence week | Only the headline and about 24 of the 138 cards were read one by one by the reviewer. | CHECK | - | NOTE: about what the review covered, not a fault |
| B05-164 | Markets > Insight > Momentum > Ladder | "50 sessions" counts each series' own stored closes, which differ in length, so `S&P 500 17th −3.1%` (from 16 Oct) and SPY `−4.3%` (from 15 Oct): the same index reads two ways on one board; from the same date the S&P figure is −4.1%. | WRONG | FREE | FIXED |
| B05-165 | Markets > Insight > Momentum > Ladder | Every CFD-sourced series (indices, FX, metals) is on a different calendar from the ETF and share series. | WRONG | FREE | FIXED |
| B05-166 | Markets > Insight > Momentum > Ladder | The third figure on each row (`↗ 71st`) has no label and the columns have no heads; the hover says it is the change in the 50-session move over 20 sessions. | MISSING | FREE | FIXED |
| B05-167 | Markets > Insight > Momentum; Unusual now; Cross-asset | The ladder overlaps Unusual (20-day moves) and Cross-asset. | MOVE | - | NOT NEEDED: A mild overlap of three boards; merging adds nothing. |
| B05-168 | Markets > Insight > Momentum > Open row | The chart stops at 1,050 px with blank space to the right. | LAYOUT | FREE | FIXED |
| B05-169 | Markets > Insight > Momentum > Stalled and turning | `Accelerating hardest: Platinum −15%, 24th → 7th` reads as a contradiction (it fell in rank and is called accelerating). | MISLEADING | FREE | FIXED |
| B05-170 | Markets > Insight > Momentum > Stalled and turning; Ladder | The ladder calls the group `STALLED FALL`, this view `Stalled laggards`: two names for one list. | WORDING | FREE | FIXED |
| B05-171 | Markets > Insight > Momentum > What the educator says (fold) | Internal wording: `an educator in the informational lane (source clip not located in the stored notes)`. | WORDING | FREE | FIXED |
| B05-172 | Markets > Insight > Momentum > What the educator says (fold) | Jargon: `Holm p 0.32`, `rotated-flag placebo`, `MDE 0.031`. | WORDING | FREE | FIXED |
| B05-173 | Markets > Insight > Momentum > What the educator says (fold) | There is no plain sentence on top ("tested on 30 markets over 13 years: a stall after a run did not predict a fall"). | MISSING | FREE | FIXED |
| B05-174 | Markets > Insight (whole tab) | Order: Unusual now, Cross-asset, Risk flags, Level engine, Spreads & ratios, Gold, Momentum, Sector rotation, then Economies, Bank credit, Evidence week marked as background. | LAYOUT | FREE | FIXED |
| B05-175 | Markets > Correlations & hedges, Insight | Several states were read as text only, not pictured (Matrix 6 of 9 states, Factors 6 of 9, Level engine EOD and three markets, ladder rows beyond the first screens); "Play the trail", exports and the replay's play button were not pressed. | CHECK | - | NOTE: about what the review covered, not a fault |

## fr06 Currencies, Macro > Economy

| ID | Where | Issue | Kind | Data | Status |
|---|---|---|---|---|---|
| B06-001 | Currencies > Currency strength board | `One currency is doing most of the moving (45% of the board's strength)`: 45% is not "most", and the sentence does not name the currency. | WRONG | FREE | FIXED |
| B06-002 | Currencies > Currency strength board | The board's figures were not checked against its data route by the reviewer (internal consistency only). | CHECK | - | NOT A FAULT |
| B06-003 | Currencies > Currency strength board | There is no note that this is a holiday-thin week, when a 1H unit of 0.028% makes NZD `−4.3×` only about a 0.12% move. | MISSING | FREE | FIXED |
| B06-004 | Currencies > Currency strength board | The board has no history (no intraday path since 00:00 London, no 20-session line), so a trader cannot see whether AUD's lead is building or fading. | MISSING | FREE | WISH: The board needs a stored path to show building or fading. |
| B06-005 | Currencies > Currency strength board | A 5-line grey unit paragraph sits under the bars; fold it. | LAYOUT | FREE | FIXED |
| B06-006 | Currencies > Currency strength board | The `UNIT CHANGED 2026-12-22` banner is now a week old and still showing. | STALE | FREE | FIXED |
| B06-007 | Currencies > Currency strength board | The value column jitters sideways on rows whose bar track is a different width (GBP row in 1H, 4H, 1D, 1W). | LAYOUT | FREE | FIXED |
| B06-008 | Currencies > Who has out-run whom (pair matrix) | The matrix sits below the board; at wide widths it could sit beside it (half its numbers mirror the other half). | LAYOUT | FREE | FIXED |
| B06-009 | Currencies > Who has out-run whom (pair matrix) | The hover does not show the pair's own move in pips or % or its call (long / short / flat). | MISSING | FREE | FIXED |
| B06-010 | Currencies > Who has out-run whom (pair matrix) | Cells do not mark where the site has a call on the pair. | MISSING | FREE | FIXED |
| B06-011 | Currencies > Desk bias record line | The most important honesty fact on the tab (desk right `121 of 208 (58%)` at 5 sessions against `133 of 208 (64%)` for always backing the dollar) is a two-line unframed grey sentence, 37 px high, easy to miss. | LAYOUT | FREE | FIXED |
| B06-012 | Currencies > Desk bias record line | It sits between two large cards; it should be a chip row at the head of the map and cards, which it qualifies. | MOVE | FREE | FIXED |
| B06-013 | Currencies > Desk bias record line | It is not a card in the house style with two hit-rate dials (desk vs always-dollar), per-currency rows and the count needed before it can be called. | MISSING | FREE | FIXED |
| B06-014 | Currencies > G10 factor scorecard | Two reasons for one dash: the footnote says `no daily 2-year yield for GBP, NZD, CHF in the feed`; the hovers say GBP is `stale (last 2026-12-17)` and CHF `stale (last 2026-11-30)`. | CONTRADICTION | FREE | FIXED |
| B06-015 | Currencies > G10 factor scorecard; Currency cards (AUD) | The AUD card says `factor composite +0.24`; this table says `0.0 7/7`. | CONTRADICTION | FREE | FIXED |
| B06-016 | Currencies > G10 factor scorecard; Currency cards (USD) | The USD card says `ratesMom +0.79`; this table says `+0.9`. | CONTRADICTION | FREE | FIXED |
| B06-017 | Currencies > G10 factor scorecard | Grammar in the hovers: `Factors agrees with the book`. | WORDING | FREE | FIXED |
| B06-018 | Currencies > G10 factor scorecard | NZD is marked `LEANS` where the desk is neutral and the composite is +0.7, and the hover says `leans with the book`, which is not what is happening. | WRONG | FREE | FIXED |
| B06-019 | Currencies > G10 factor scorecard | `built 2026-12-29 09:53 UTC` is the only UTC stamp on a tab that otherwise uses London time. | WORDING | FREE | FIXED |
| B06-020 | Currencies > G10 factor scorecard | Nothing on it is usable as a lean, and the composite is admitted to include two null factors. | MISLEADING | - | LABELLED |
| B06-021 | Currencies > G10 factor scorecard | The "desk read" column packs two ideas (the desk word, the factor relation) into one cell. | LAYOUT | FREE | LABELLED |
| B06-022 | Currencies > G10 factor scorecard | It is reference: it should follow the cards and be folded by default, not sit ahead of the priced-vs-desk panel. | MOVE | FREE | FIXED |
| B06-023 | Currencies > G10 factor scorecard | There is no 20-session change arrow per cell (which factor moved). | MISSING | FREE | WISH: Needs stored factor history. |
| B06-024 | Currencies > What's priced vs what the desk thinks | A signed zero: `1w −0bp` on the EUR, CAD and AUD rows and `(−0bp in a week)` in four folds. | WORDING | FREE | FIXED |
| B06-025 | Currencies > What's priced vs what the desk thinks | Two quotes are cut mid-sentence: `...by voter Michelle W.` (Fed) and `...is narrowing as the BoJ hikes, which i` (BoJ). | WORDING | FREE | FIXED |
| B06-026 | Currencies > What's priced vs what the desk thinks | Typo `unanimus` (RBA quote). | WORDING | FREE | FIXED |
| B06-027 | Currencies > What's priced vs what the desk thinks; cards | BoE tone: the fold quotes `tone score 0.35, HAWKISH`; the card and pop-up say `NEUTRAL 0.35`. | CONTRADICTION | FREE | FIXED |
| B06-028 | Currencies > What's priced vs what the desk thinks; cards | BoC tone: the fold quotes `tone score 0.60, HAWKISH`; the card says `NEUTRAL 0.45`. | CONTRADICTION | FREE | FIXED |
| B06-029 | Currencies > What's priced vs what the desk thinks; cards | SNB tone: the fold quotes `tone score 0.30, HAWKISH only in the sense of a cautious hold`; the card says `NEUTRAL 0.45`. | CONTRADICTION | FREE | FIXED |
| B06-030 | Currencies > What's priced vs what the desk thinks; cards | RBA tone: the fold quotes `tone score -0.15, MIXED`; the card says `HAWKISH 0.55` (minutes against statement, not said). | CONTRADICTION | FREE | FIXED |
| B06-031 | Currencies > What's priced vs what the desk thinks | Code names shown: `econ-trend`, `econ-surprise`, `rbnz/latest`, `cot-state`, `speech-drift`. | WORDING | FREE | FIXED |
| B06-032 | Currencies > What's priced vs what the desk thinks (Fed) | The fold's Fed quote gives `hike probability of 95.3% for 2027-03-17` from a path `5 days old` beside the live `88%` for 27 Jan: different meetings, but nothing says so at a glance. | MISLEADING | FREE | LABELLED |
| B06-033 | Currencies > What's priced vs what the desk thinks (BoE) | BoE pricing is `12 DAYS OLD` (flagged). | STALE | FREE | LABELLED |
| B06-034 | Currencies > What's priced vs what the desk thinks (RBNZ) | RBNZ has no pricing; NZ bank-bill futures via IBKR (a few pounds) would give it if the account lists them, otherwise say "not available" once. | MISSING | PAID LATER | WISH: No free source; the reason is already given at js/terminal/cbPricingCore.js:221. |
| B06-035 | Currencies > What's priced vs what the desk thinks | Open folds are 2,120 px of prose. | LAYOUT | FREE | FIXED |
| B06-036 | Currencies > What's priced vs what the desk thinks; Macro > Rates & central banks | The market half is the same dataset as the pricing boards on Macro > Rates & central banks. | MOVE | - | LABELLED |
| B06-037 | Currencies > What's priced vs what the desk thinks | There is no 12-month path sparkline per bank. | MISSING | FREE | WISH: A small path line per bank is a drawing extra; the changes are in figures. |
| B06-038 | Currencies > What's priced vs what the desk thinks | The footnote promises a flag when pricing moved 10bp+ with the desk unmoved; none fired today, so the reader cannot tell it exists. | MISSING | FREE | FIXED |
| B06-039 | Currencies > The desk's currency read by country (map); cards; pop-up | Four forms of one Fed rate on one tab: map `4.00–4.25%`, USD card chip `policy 4.13%`, pop-up bar `4.13%`, pop-up chip `policy 4.00–4.25%`, desk sentence `the 4.125% policy rate`. | CONTRADICTION | FREE | FIXED |
| B06-040 | Currencies > The desk's currency read by country (map) | Rates are undated on the map and the panel has no date. | MISSING | FREE | FIXED |
| B06-041 | Currencies > The desk's currency read by country (map) | 631 px tall for eight labels already on the cards below; nothing is clickable. | LAYOUT | FREE | FIXED |
| B06-042 | Currencies > The desk's currency read by country (map) | It duplicates the card heads; fold by default or shrink to a strip beside the cards. | MOVE | FREE | FIXED |
| B06-043 | Currencies > The desk's currency read by country (map) | The map is not coloured by today's strength or the 12-month priced path, and labels do not open the currency pop-up. | MISSING | FREE | NOT NEEDED: Owner decision 29 Dec: fold the currency map. |
| B06-044 | Currencies > Currency cards grid | Code names in prose: `ratesMom +0.79 and priceMom +1.65`. | WORDING | FREE | FIXED |
| B06-045 | Currencies > Currency cards grid (GBP, CHF, AUD) | Three desk sentences are bare templates, not reasons: GBP `BoE policy rate 4%; 2-year yield 32.7bp below the US on 2026-12-17; factor composite +0.19; macro scorecard +0.12`, and the same for CHF and AUD. | WORDING | FREE | LABELLED |
| B06-046 | Currencies > Currency cards grid (CHF) | CHF's 2-year gap is dated `2026-11-30`, a month old, and is used as the reason. | STALE | FREE | LABELLED |
| B06-047 | Currencies > Currency cards grid (AUD, USD) | AUD is `BEARISH −1` while it is the strongest currency on every window but 1H; USD is `BULLISH +1` at `+0.05×`; nothing on the card says price is running against the read. | MISLEADING | FREE | FIXED |
| B06-048 | Currencies > Currency cards grid (NZD); pop-up | Two figures called "surprise": the card says `Economic surprises +1.64` (a z-score) while a pop-up driver says `NZD +0.19 (n=10 recent — small)` (the index). | CONTRADICTION | FREE | FIXED |
| B06-049 | Currencies > Currency cards grid (NZD) | NZD carries `NO RBNZ STATEMENT READ` (blocked by the bank's firewall). | MISSING | FREE | WISH: The bank blocks automatic reading; the page says so. |
| B06-050 | Currencies > Currency cards grid | The grey bias record takes five lines at the top of every card, above the reason; put it behind a chip and lead with lean, today's strength and priced path. | LAYOUT | FREE | FIXED |
| B06-051 | Currencies > Currency cards grid | The red/green strip under "typical moves" has no label (it is the macro factor shares, per the hover). | MISSING | FREE | FIXED |
| B06-052 | Currencies > Currency cards grid | Five cards then three, leaving two empty slots. | LAYOUT | FREE | FIXED |
| B06-053 | Currencies > Currency cards grid | The cards should lead with the strength board, ahead of the scorecard and the map. | LAYOUT | FREE | FIXED |
| B06-054 | Currencies > Currency cards grid | There is no "price against the read" chip when strength rank and desk score disagree by 5+ places, and no single line per currency of desk lean, priced path, positioning and strength. | MISSING | FREE | FIXED |
| B06-055 | Currencies > Currency cards grid | Cards are ordered by desk score; they should be ordered by today's strength with the desk order as a toggle. | LAYOUT | FREE | FIXED |
| B06-056 | Currencies > Currency cards grid | There is no 20-session price sparkline against the basket. | MISSING | FREE | WISH: A small price line per card is a drawing extra. |
| B06-057 | Currencies > Currency cards grid; pop-ups | Every pair in all eight pop-ups is `FLAT / NO CALL`, the read is untested and its record says coin toss: the tab gives nothing to trade. | MISSING | - | LABELLED |
| B06-058 | Currencies > Card pop-up: USD | `10Y − CPI 1.31%` (bar) and `10y − CPI +1.24%` (chip) on the same sheet: daily against monthly, said only in the hovers. | CONTRADICTION | FREE | FIXED |
| B06-059 | Currencies > Card pop-up: USD | CPI `3.73%` (bar) and `3.7%` (macro picture) on one sheet. | CONTRADICTION | FREE | FIXED |
| B06-060 | Currencies > Card pop-up: USD | Drivers carry tags `[TIER1 +CB]`, `[TIER2 +CREDIT]`; `3-month mean at 463.96 bp` is machine text. | WORDING | FREE | FIXED |
| B06-061 | Currencies > Card pop-up: USD | A driver says `20-day change in US 2y is +11 bp`; the factor hover says `2y +16 bp 1m`. | CONTRADICTION | FREE | FIXED |
| B06-062 | Currencies > Card pop-up: USD | Wording changes include `EDT → EST`. | WORDING | FREE | FIXED |
| B06-063 | Currencies > Card pop-ups (all): composite bar | The composite bar scales negative and positive halves separately: on USD the one negative factor (External `−0.71`) gets half the width and looks as large as the five positive factors together (`+1.39`); on CAD Labour `−0.23` fills half the bar and External `+0.47` a fifth. | WRONG | FREE | FIXED |
| B06-064 | Currencies > Card pop-up: USD | The sheet is 2,347 px long; the tone chart uses a third of the width and leaves the rest empty. | LAYOUT | FREE | LABELLED |
| B06-065 | Currencies > Card pop-up: USD | `no release in the next 9 days` repeats eight times. | LAYOUT | FREE | FIXED |
| B06-066 | Currencies > Card pop-ups | Sparklines have no axis or value. | MISSING | FREE | FIXED |
| B06-067 | Currencies > Card pop-up: USD; Macro > Credit & liquidity | The credit and funding drivers duplicate Macro > Credit & liquidity. | MOVE | - | LABELLED |
| B06-068 | Currencies > Card pop-up: USD | There is no dollar index line with today's level and 20-session change (the wire says "21-month highs" and no panel in the slice shows the level). | MISSING | FREE | BUILT already (31 Dec check) |
| B06-069 | Currencies > Card pop-up: JPY | The first key driver ends mid-word: `...narrowing as the BoJ hikes, which i`. | WORDING | FREE | FIXED |
| B06-070 | Currencies > Card pop-up: JPY | Grammar: `1 days ago`. | WORDING | FREE | FIXED |
| B06-071 | Currencies > Card pop-up: JPY | Trade `−1,216.6B` has no currency (yen). | MISSING | FREE | FIXED |
| B06-072 | Currencies > Card pop-up: JPY | Retail `99.4% long USD/JPY` in a driver against `JPY retail 35% long` in the factor hover: opposite framings of the retail book with no bridge. | CONTRADICTION | FREE | FIXED |
| B06-073 | Currencies > Card pop-up: JPY; Macro scorecard | Drivers quote the macro scorecard `as of 2026-12-18`; the scorecard panel carries no date. | MISSING | FREE | FIXED |
| B06-074 | Currencies > Card pop-up: JPY | The weakest currency of the week (`−1.8×`) is `NEUTRAL 0` while the wire says `yen near 5-month low` and `nears intervention threshold`; intervention risk is in the headlines only, with no USD/JPY level against past intervention zones (public Ministry of Finance data). | MISSING | FREE | LABELLED |
| B06-075 | Currencies > Card pop-ups | The header changes shape per currency: JPY shows two bars where USD shows six; GBP's is a single full-width `policy 4.00%` bar, a chart of one number. | LAYOUT | FREE | FIXED |
| B06-076 | Currencies > Card pop-up: GBP | Chip `NEUTRAL · TONE 0.35`; the driver directly under it says `(hawkish score 0.35, HAWKISH)`. | CONTRADICTION | FREE | FIXED |
| B06-077 | Currencies > Card pop-up: GBP; Macro > Economy table | A driver gives Q3 GDP as `GBP +0.74 q/q (z +1.41, strongest score)`; the macro picture and the Economy table say `0.6%`. | CONTRADICTION | FREE | FIXED |
| B06-078 | Currencies > Card pop-up: GBP (also CAD, CHF) | CPI at 3.6% against 3.7% expected is labelled `▼ WEAKER` in red: a softer inflation print reads as bad news; say "higher / lower than expected". | MISLEADING | FREE | FIXED |
| B06-079 | Currencies > Card pop-up: GBP | The UK 2-year yield (`4.48%, 17 Dec STALE`) is 12 days old and the gap to the US is the desk's stated reason; a daily UK 2-year is free from the Bank of England's curve. | STALE | FREE | LABELLED |
| B06-080 | Currencies > Card pop-up: GBP | `state A` (code name) in the COT driver. | WORDING | FREE | FIXED |
| B06-081 | Currencies > Card pop-up: CAD | Wording changes are fragments with no meaning: `subject → expects growth`, `end → time`, `revised → picked`. | WORDING | FREE | FIXED |
| B06-082 | Currencies > Card pop-up: CAD | The composite bar label is clipped to `NFLATIO`. | LAYOUT | FREE | FIXED |
| B06-083 | Currencies > Card pop-up: CAD | The confidence reading is five months old (`as of 2026-07-01`) and still counts. | STALE | FREE | LABELLED |
| B06-084 | Currencies > Card pop-up: CAD | The wire's dated event risk (`Trump could hike tariffs on Canadian vehicles and auto parts to 50% on Jan. 1`) is not in "what would change it" or on any calendar in the slice. | MISSING | FREE | WISH: Needs dated political events in the calendar. |
| B06-085 | Currencies > Card pop-up: CAD | Oil is not shown beside CAD (WTI level and 20-session change); the terms-of-trade figure (commodity index 108.7, −10.6% over 3 months) is only in a hover. | MISSING | FREE | FIXED |
| B06-086 | Currencies > Card pop-up: CAD | 2-year yield `3.24% (24 Dec STALE)`; only 4 of 8 meeting tones are stored. | STALE | FREE | LABELLED |
| B06-087 | Currencies > Card pop-up: NZD | A driver gives Q3 GDP as `NZD +0.60`; the macro picture and the Economy table say `0.3%`. | CONTRADICTION | FREE | FIXED |
| B06-088 | Currencies > Card pop-up: NZD (also CHF, AUD) | The five wire headlines are general Cuba-strike stories each tagged `NZD ▼` (and `CHF ▲` on CHF); none mentions the country. | MISLEADING | FREE | FIXED |
| B06-089 | Currencies > Card pop-up: NZD; Macro scorecard | External `−1.00` rests on an engine series while the calendar feed for NZ trade stopped in 2019 (`feed stopped Jul 2019`); the scorecard counts it at full weight. | STALE | FREE | LABELLED |
| B06-090 | Currencies > Card pop-up: NZD | `no 2-year series held`: a NZ 2-year is free from the RBNZ wholesale rates table (monthly B2 file). | MISSING | FREE | NOT NEEDED: Owner decision 6 Dec: no New Zealand 2-year pull. |
| B06-091 | Currencies > Card pop-up: NZD | Unemployment `5.7%` is `55 days ago`. | STALE | FREE | LABELLED |
| B06-092 | Currencies > Card pop-up: EUR | CPI `3.63%` in the header and `3.7%` eight rows lower; the sheet does not explain the two sources. | CONTRADICTION | FREE | FIXED |
| B06-093 | Currencies > Card pop-up: EUR; Macro > Economy > Nowcasts | A driver says `The Cleveland Fed nowcast for 2026-12 is CPI 2.2% and core 2.41%, up from -0.062% and 2.11%`; the Nowcasts panel gives 0.02% and 0.24% month on month. Two figures were multiplied by 100 and 10 and a third left alone. | WRONG | FREE | FIXED |
| B06-094 | Currencies > Card pop-up: EUR; Macro > Economy > headline | A driver says `Regime is reflation ... USD and GBP reflation, EUR stagflation`; the Economy headline strip says the US quadrant is `Stagflation`. | CONTRADICTION | FREE | LABELLED |
| B06-095 | Currencies > Card pop-up: EUR | The 10y (`3.30%`) is a monthly average (2026-11-01) beside a daily policy rate, shown as like bars; a daily Bund 10y is already held. | MISLEADING | FREE | FIXED |
| B06-096 | Currencies > Card pop-up: EUR | Trade `−18.3B` against `−5.2B` expected (z −1.4) is a large miss with no comment. | MISSING | FREE | WISH: A comment on one print; the miss is already scored. |
| B06-097 | Currencies > Card pop-up: CHF | The 2-year figure (`0.40%, 30 Nov STALE`) is a month old and is the card's stated reason; a daily Swiss 2-year is free from the SNB data portal. | STALE | FREE | LABELLED |
| B06-098 | Currencies > Card pop-up: CHF | Tone chip `0.45`; the driver on the same sheet says `hawkish score 0.30`. | CONTRADICTION | FREE | FIXED |
| B06-099 | Currencies > Card pop-up: CHF | CPI `1.48%` in the header, `1.4%` in the row. | CONTRADICTION | FREE | FIXED |
| B06-100 | Currencies > Card pop-up: CHF | `10Y − CPI −0.90%` is drawn as a long red bar, longer than the `+0.58%` 10y bar above it; negative and positive share one unsigned scale. | WRONG | FREE | FIXED |
| B06-101 | Currencies > Card pop-up: CHF | The tone chart's dates read `20 Mar · 11 Dec · 10 Dec` (two years of quarterly meetings, years not shown). | WORDING | FREE | FIXED |
| B06-102 | Currencies > Card pop-up: CHF | The composite bar label is clipped to `ROWT`. | LAYOUT | FREE | FIXED |
| B06-103 | Currencies > Card pop-up: CHF | Only 2 of 8 meeting tones are stored. | MISSING | FREE | WISH: Needs more Swiss statements stored. |
| B06-104 | Currencies > Card pop-up: CHF | There is no EUR/CHF level or SNB sight deposits (weekly, public) as the intervention read. | MISSING | FREE | LABELLED |
| B06-105 | Currencies > Card pop-up: AUD | Chip `HAWKISH · TONE 0.55`; the priced-vs-desk fold quotes `tone score -0.15, MIXED` for the 8 December item. | CONTRADICTION | FREE | FIXED |
| B06-106 | Currencies > Card pop-up: AUD | Confidence `6.7%` is a monthly change where New Zealand's Westpac figure is the index level `91.4`. | MISLEADING | FREE | FIXED |
| B06-107 | Currencies > Card pop-up: AUD | Driver text garbled: `trough scorecard business confidence -0.71`. | WORDING | FREE | FIXED |
| B06-108 | Currencies > Card pop-up: AUD | The composite bar label is clipped to `ER`. | LAYOUT | FREE | FIXED |
| B06-109 | Currencies > Card pop-up: AUD | The sheet is `BEARISH` with the market pricing 46bp of cuts while CPI is `4.90%`, the last statement is "hawkish" and AUD is the strongest currency today and this week; no line states the tension. | MISSING | FREE | FIXED |
| B06-110 | Currencies > Card pop-up: AUD | Iron ore and copper are not shown beside AUD (the terms-of-trade index 88.3, z +2.06, is only in a hover). | MISSING | FREE | FIXED |
| B06-111 | Currencies > Card pop-up: AUD | 2-year yield `4.58% (23 Dec STALE)`; retail sales marked `OLDER`. | STALE | FREE | LABELLED |
| B06-112 | Currencies > Card pop-ups | The "policy-rate hierarchy" and "trend-basket" drivers repeat word for word in five to six pop-ups. | LAYOUT | FREE | LABELLED |
| B06-113 | Currencies (whole tab) | There is no one source per shared figure (policy rate, CPI, tone word and score, composites, GDP) read by cards, pop-ups, map and desk text alike; desk sentences cite numbers frozen at run time. | MISSING | FREE | FIXED |
| B06-114 | Macro > Economy > "World economies" link strip | It points at a page that covers the same ground as the table directly below. | MOVE | - | FIXED |
| B06-115 | Macro > Economy > The headline word | `US growth BELOW TREND` and quadrant `Stagflation` sit with a `4.3%` final GDP quarter, OECD `EXPANSION`, scorecard growth `+0.38`, `+63bp` of Fed hikes priced and a desk sentence saying `Regime is reflation`, all unexplained. | CONTRADICTION | FREE | FIXED (seen 31 Dec) |
| B06-116 | Macro > Economy > The headline word | The nowcast date (2026-12-23) is not on the strip, nor its path (what it was a week and a month ago). | MISSING | FREE | WISH: The date is now shown (t/plumbingView.js:87); the path needs stored history. |
| B06-117 | Macro > Economy > The headline word | Only the US gets a word though the subtitle says `one word each` and the tab covers eight economies. | MISSING | FREE | BUILT already (31 Dec check) |
| B06-118 | Macro > Economy > The eight economies, side by side | Mixed precision in one column: `1.05%`, `0.4%`, `−0.19%`. | WORDING | FREE | FIXED (seen 31 Dec) |
| B06-119 | Macro > Economy > The eight economies, side by side | Australia's and New Zealand's wages are `manufacturing · Q2 26`, two quarters old. | STALE | FREE | LABELLED (seen 31 Dec) |
| B06-120 | Macro > Economy > The eight economies; grid | Canada's CPI release date reads `13 Dec` here and `15d` (14 Dec) on the grid below; Australia's PMI `released 15 Dec` here and `13d` (16 Dec) below. | CONTRADICTION | FREE | FIXED (seen 31 Dec) |
| B06-121 | Macro > Economy > The eight economies, side by side | Two known splits are admitted only in hovers: euro CPI 3.7% print against the 3.63% series; UK GDP 0.6% against the engine's 0.74%. | CONTRADICTION | FREE | FIXED (seen 31 Dec) |
| B06-122 | Macro > Economy > The eight economies, side by side | No visual encoding at all: no tint against each bank's target, no direction arrows or sparklines. | MISSING | FREE | WISH: Tints and arrows on the table are a drawing extra. |
| B06-123 | Macro > Economy > The eight economies; grid; Insight | It shows the same prints as the grid below and the Insight "World economies" page. | MOVE | - | FIXED |
| B06-124 | Macro > Economy > The eight economies, side by side | There are no policy rate and real policy rate (policy less CPI) columns. | MISSING | FREE | WISH: Real policy rates are on the central-bank board; a second copy can wait. |
| B06-125 | Macro > Economy > Currency × indicator grid | The legend's two colour swatches do not draw, so the line reads `stronger than expectedweaker than expected▲ ▼ = beat or miss`. | BROKEN | FREE | FIXED (seen 31 Dec) |
| B06-126 | Macro > Economy > Currency × indicator grid; Evidence Book row | The footer says `Surprise size widens the release session's range`; the Evidence chip on the same section says `UNDERPOWERED ... Do NOT scale the range by the SIZE of the surprise`. | CONTRADICTION | FREE | FIXED (seen 31 Dec) |
| B06-127 | Macro > Economy > Currency × indicator grid | Ages are elapsed 24-hour periods (`12d` at 09:25 became `13d` at 10:10 for the same PMI), not trading days as the site's rule says elsewhere. | WRONG | FREE | LABELLED (seen 31 Dec) |
| B06-128 | Macro > Economy > Currency × indicator grid | The US PMI/ISM cell shows the S&P Global flash miss (`52.2 vs 54.0, z −2.4`) while the ISM beat (55.4 vs 55.0) sits in the drill's small print: the newer print, not the one the market trades. | MISLEADING | FREE | FIXED (seen 31 Dec) |
| B06-129 | Macro > Economy > Currency × indicator grid | Units are missing on several cells: JPY GDP `−0.2%`, JPY retail `2.2%`, NZD PPI `0.8%`, CAD retail `−1.0%`, JPY trade `−1,216.6B`. | MISSING | FREE | BUILT already (31 Dec check) |
| B06-130 | Macro > Economy > Currency × indicator grid | Mixed measures in one column: labour is payrolls for the US and the unemployment rate for the rest; confidence is an index for most and `6.7%` for Australia. | MISLEADING | FREE | LABELLED (seen 31 Dec) |
| B06-131 | Macro > Economy > Currency × indicator grid | The Trade column is twice as wide as the rest and several cells wrap the age onto a third line. | LAYOUT | FREE | LATER: does not change the morning read |
| B06-132 | Macro > Economy > Currency × indicator grid | The grid should lead the section. | LAYOUT | FREE | LATER: does not change the morning read |
| B06-133 | Macro > Economy > Currency × indicator grid | There is no "next print" row or marker per cell. | MISSING | FREE | BUILT already (31 Dec check) |
| B06-134 | Macro > Economy > Currency × indicator grid | There is no surprise-momentum column (the 120-day index exists on the factor scorecard). | MISSING | FREE | WISH: One more column; the surprise index is on the factor scorecard. |
| B06-135 | Macro > Economy > Grid drill drawer | A year of prints is missing with no note: USD GDP runs 23 Dec 2026, 30 Sept 2026, then 27 Mar 2025; CHF GDP runs 30 Nov 2026 then 28 Aug 2025. | BROKEN | FREE | FIXED (seen 31 Dec) |
| B06-136 | Macro > Economy > Grid drill drawer (CHF GDP) | The CHF GDP 30 Nov row shows prior `1.7%` on a q/q series (the y/y figure, by the look of it). | WRONG | FREE | FIXED (seen 31 Dec) |
| B06-137 | Macro > Economy > Grid drill drawer | z is blank where a surprise exists: all six EUR CPI rows (`3.2% vs 3.3%`), GBP unemployment 17 Nov and 20 Oct, AUD CPI 28 Oct. | BROKEN | FREE | LABELLED (seen 31 Dec) |
| B06-138 | Macro > Economy > Grid drill drawer | Stale family items shown as current: GBP `Average Earnings Index 3m/y 5.3% vs 5.5% (10 Jun)` against wages 3.3% (15 Dec) in the table above; USD `Philly Fed 37.8 (17 Sept)`. | STALE | FREE | FIXED (seen 31 Dec) |
| B06-139 | Macro > Economy > Grid drill drawer (CAD retail) | CAD retail lists two different figures on the same date twice (20 Nov: `−1.5%` and `0.8%`; 23 Oct: `0.7%` and `1.2%`). | WRONG | FREE | FIXED (seen 31 Dec) |
| B06-140 | Macro > Economy > Grid drill drawer | CAD PPI and CHF confidence print `last 0 prints, oldest to newest (left to right)` over an empty space. | BROKEN | FREE | FIXED (seen 31 Dec) |
| B06-141 | Macro > Economy > Grid drill drawer; Macro scorecard | Engine readings are old and feed the Macro scorecard: growth `as of 2026-07-01 · 181d old` (USD, JPY, CHF), PMI `89d old`, NZ labour `181d old`. | STALE | FREE | FIXED (seen 31 Dec) |
| B06-142 | Macro > Economy > Grid drill drawer | The EUR confidence engine `reads Germany, not the euro area`. | WRONG | FREE | LABELLED (seen 31 Dec) |
| B06-143 | Macro > Economy > Grid drill drawer | JPY GDP mixes preliminary and final prints (7 Dec `−0.2%` prior `0.0%`; 8 Sept `0.4%`). | WRONG | FREE | FIXED (seen 31 Dec) |
| B06-144 | Macro > Economy > Grid drill drawer | The right half is mostly empty under a small sparkline with no axis; plot actual against expected as paired dots over 12 prints there. | LAYOUT | FREE | FIXED (seen 31 Dec) |
| B06-145 | Macro > Economy > Grid drill drawer | Filling the missing z-scores and year-long history gaps properly needs a paid calendar feed with consensus history (which the owner has ruled out); the free fix is to mark the gaps. | MISSING | PAID LATER | BUILT already (31 Dec check) |
| B06-146 | Macro > Economy > Grid drill drawer | Only 17 of 64 cells were opened by the reviewer. | CHECK | - | NOT FIXED |
| B06-147 | Macro > Economy > Macro scorecard | No date anywhere on the panel, while the desk text calls it `as of 2026-12-18` and its inputs are up to 181 days old. | STALE | FREE | FIXED (seen 31 Dec) |
| B06-148 | Macro > Economy > Macro scorecard | No unit or range is stated on the panel (the drill says −1 to +1). | MISSING | FREE | BUILT already (31 Dec check) |
| B06-149 | Macro > Economy > Macro scorecard | JPY ranks first on growth `+0.33` while Japan's latest GDP is −0.2% and its growth engine reads −0.34 (averaged with a PMI engine at +1.00): the factor name hides that. | MISLEADING | FREE | FIXED (seen 31 Dec) |
| B06-150 | Macro > Economy > Macro scorecard | Its own status (tested or not) is not on the panel, while the desk text calls its pair `long JPY / short AUD with a 0.56 gap`, which reads like a trade idea with no evidence label. | MISSING | FREE | BUILT already (31 Dec check) |
| B06-151 | Macro > Economy > Macro scorecard | A plain numeric table inside a card, the least "terminal-like" panel; draw each row as the pop-up's factor bar. | LAYOUT | FREE | FIXED (seen 31 Dec) |
| B06-152 | Macro > Economy > Macro scorecard | It duplicates the grid's composite column and each pop-up's composite; merge it into the grid as an expandable block. | MOVE | FREE | FIXED |
| B06-153 | Macro > Economy > Leading indicators · OECD | `Germany EUR` stands in for the euro area without saying so. | MISLEADING | FREE | FIXED (seen 31 Dec) |
| B06-154 | Macro > Economy > Leading indicators · OECD | New Zealand and Switzerland are absent with no note. | MISSING | FREE | BUILT already (31 Dec check) |
| B06-155 | Macro > Economy > Leading indicators · OECD | The panel is not marked tested or untested. | MISSING | FREE | BUILT already (31 Dec check) |
| B06-156 | Macro > Economy > Leading indicators · OECD | China's contraction (`96.49 −1.22`) is not read across to AUD and NZD, their largest buyer. | MISSING | FREE | BUILT already (31 Dec check) |
| B06-157 | Macro > Economy > Nowcasts | The previous month's nowcast and the tested note (`N1 null, N2 insufficient: context, not a lean`) are held in the data and not shown. | MISSING | FREE | BUILT already (31 Dec check) |
| B06-158 | Macro > Economy > Nowcasts | Four figures, then about 480 px of empty card. | LAYOUT | FREE | FIXED |
| B06-159 | Macro > Economy > Nowcasts | Missing: the nowcast path through the month, last month's nowcast against the print, consensus for the next CPI, and the y/y the m/m implies. | MISSING | FREE | WISH: Needs the nowcast path stored through the month. |
| B06-160 | Macro > Economy > Nowcasts | US only: no nowcast for any other economy (none is free at this quality), and the panel does not say so. | MISSING | PAID LATER | BUILT already (31 Dec check) |
| B06-161 | Macro > Economy > Releases and who is positioned: summary line | Punctuation fault: `...short GBP (3rd percentile); and leaning short CHF`. | WORDING | FREE | FIXED (seen 31 Dec) |
| B06-162 | Macro > Economy > Releases and who is positioned: summary line | The first prints of January fall just outside the seven-day window and are not mentioned ("next after that"). | MISSING | FREE | BUILT already (31 Dec check) |
| B06-163 | Macro > Economy > Releases and who is positioned: summary line | This sentence deserves to be near the top of the tab. | MOVE | FREE | FIXED |
| B06-164 | Macro > Economy > Who is positioned · leveraged funds | Three words for one book: the data marks CHF crowded with state "mid-range"; the panel shows `leaning short`. | CONTRADICTION | FREE | FIXED (seen 31 Dec) |
| B06-165 | Macro > Economy > Who is positioned · leveraged funds | There is no USD row (the factor table derives one: 63rd). | MISSING | FREE | NOT NEEDED: The dollar's positioning is on Currencies (t/dollarView.js:41); a second copy repeats it. |
| B06-166 | Macro > Economy > Who is positioned · leveraged funds | The COT is dated 2026-12-21 (eight days old) and the next report date is not on the panel. | MISSING | FREE | BUILT already (31 Dec check) |
| B06-167 | Macro > Economy > Who is positioned; Positioning tab | It duplicates the Positioning tab by design, and warns that percentiles can differ. | MOVE | - | BUILT already (31 Dec check) |
| B06-168 | Macro > Economy > Who is positioned · leveraged funds | Missing: last week's marker as a ghost (is the crowd adding?) and the net position in contracts in the hover. | MISSING | FREE | WISH: A ghost marker for last week is a drawing extra. |
| B06-169 | Macro > Economy > High-impact releases this week | The one row reads `FOMC Meeting Minutes · no position feed · no book line`: no position figure for the dollar although the factor scorecard derives one, and no usual-size line although minutes are a regular release. | MISSING | FREE | WISH: Joining the dollar's position to one release row can wait. |
| B06-170 | Macro > Economy > High-impact releases this week | One row and about 270 px of empty card; in a quiet week add the medium-impact rows and the first rows of next week. | LAYOUT | FREE | FIXED (seen 31 Dec) |
| B06-171 | Macro > Economy > High-impact releases this week | There is no countdown to the event. | MISSING | FREE | NOT NEEDED: The Calendar covers it, and this panel is folded. |
| B06-172 | Macro > Economy > High-impact releases this week; Calendar & News | It duplicates Calendar & News. | MOVE | - | BUILT already (31 Dec check) |
| B06-173 | Macro > Economy > What the last releases did | Each country's own pair is missing: Canada's GDP is judged on gold and the S&P 500, Australia's jobs on gold, the S&P and USD/JPY, the UK's CPI on gold alone, New Zealand's GDP on nothing. | MISSING | FREE | WISH: Needs each country's own pair added to the release history. |
| B06-174 | Macro > Economy > What the last releases did | Canada's row reports the US data's move: same 13:30 timestamp, same `gold −0.69%`. | WRONG | FREE | FIXED (seen 31 Dec) |
| B06-175 | Macro > Economy > What the last releases did | `gold −0.69%` in 30 minutes on an in-line print is labelled `IN LINE`; the chip means "in line with history for that surprise size", which a reader will not take from it. | MISLEADING | FREE | FIXED (seen 31 Dec) |
| B06-176 | Macro > Economy > What the last releases did | The 4-hour figures and labels (several "overreaction" / "opposite") are in hovers only. | MISSING | FREE | BUILT already (31 Dec check) |
| B06-177 | Macro > Economy > What the last releases did | Chips wrap (`IN / LINE`). | LAYOUT | FREE | LATER: does not change the morning read |
| B06-178 | Macro > Economy > What the last releases did; Release Reaction page | It overlaps the Release Reaction page. | MOVE | - | FIXED |
| B06-179 | Macro > Economy > How releases ran, by volatility regime | The header says `276 study releases` while the rows are 81 + 187 + 35 = 303. | CONTRADICTION | FREE | FIXED (seen 31 Dec) |
| B06-180 | Macro > Economy > How releases ran, by volatility regime | The right-hand numbers (`52 / 143 / 27`) are unlabelled. | MISSING | FREE | BUILT already (31 Dec check) |
| B06-181 | Macro > Economy > How releases ran, by volatility regime | The finding (the "as expected" share is the same in all three regimes: 0.82 / 0.81 / 0.83) is not said, and today's regime is not shown. | MISSING | FREE | WISH: The finding is now said (t/releasesBoardView.js:70-71); today's regime is still missing. |
| B06-182 | Macro > Economy > How releases ran, by volatility regime | It is study background; fold it. | MOVE | FREE | FIXED |
| B06-183 | Macro > Economy > Front-end rate legs | Units are mixed in one column: rate futures in bp, bond futures in % of price (US 10y `−0.4%` is about 5bp higher in yield, which the reader must work out). | MISLEADING | FREE | FIXED (seen 31 Dec) |
| B06-184 | Macro > Economy > Front-end rate legs | Whether `+0.5bp` on SOFR is the implied rate or the price is not stated. | MISSING | FREE | BUILT already (31 Dec check) |
| B06-185 | Macro > Economy > Front-end rate legs | The stamp `2026-12-29 08:55` has no time zone (it is UTC; neighbours are London time). | WORDING | FREE | FIXED (seen 31 Dec) |
| B06-186 | Macro > Economy > Front-end rate legs | There is no UK, Japan, Canada or Australia leg, though the priced-vs-desk panel holds futures for all of them. | MISSING | FREE | WISH: Needs more front-end legs in the feed. |
| B06-187 | Macro > Economy > Front-end rate legs | Bund `−1.1%` and BTP `−1.3%` over five days is a real move with no comment. | MISSING | FREE | WISH: A comment rule for big moves on a folded table. |
| B06-188 | Macro > Economy > Front-end rate legs | It is an orphan at the bottom of Economy; move it to Rates (or merge with priced-vs-desk) and leave a link. | MOVE | FREE | WISH: A move of a folded table. |
| B06-189 | Macro > Economy > Evidence Book row and page links | Chip titles are cut off with `…` (`Price drifted slightly against a…`) and the full text lives only in the hover. | WORDING | FREE | FIXED (seen 31 Dec) |
| B06-190 | Macro > Economy > Evidence Book row and page links | The hover text is internal register: `survives registry FDR 10%`, `re-banked underpowered`, `not deflatable`. | WORDING | FREE | FIXED (seen 31 Dec) |
| B06-191 | Macro > Economy > Evidence Book row and page links | `VALIDATED · unconfirmed` is two words pulling opposite ways; use one status word per chip. | WORDING | FREE | FIXED (seen 31 Dec) |
| B06-192 | Macro > Economy > Evidence Book row and page links | The chips sit at the very bottom of a 5,000 px page; they should head the releases block. | LAYOUT | FREE | FIXED (seen 31 Dec) |
| B06-193 | Macro > Economy (whole tab) | Order: morning line with Evidence chips, grid (scorecard merged in), eight-economies table, positioning + releases + reactions as one block, Nowcasts and OECD, then the regime fold. | LAYOUT | FREE | FIXED (seen 31 Dec) |
| B06-194 | Currencies; Macro > Economy | Not reached by the reviewer: matrix cell clicks, the engine and page links, the "World economies" link, CSV / PNG exports, hover on the map. | CHECK | - | NOT FIXED |

## Cross-tab contradictions touching these slices

One row per entry of `cross-conflicts.md` whose locations include Markets (Assets, Monitor, World, Pair, Deep dive, Chart, River, Correlations & hedges, Insight), Currencies or Macro > Economy. Addenda are folded into their entry. Entries with no location in these tabs are left out: A25, A26, X4, X7, X8 (and the SKEW addendum to A12).

| ID | Where | Issue | Kind | Data | Status |
|---|---|---|---|---|---|
| BX-001 | A1: header chip; Markets > Pair price strip; Markets > Insight > Risk flags; Today; Record; Macro > Markets & FX; Workspace | Two things are both called "risk state": the header chip, Pair strip and book panels say `RISK-ON` while Insight > Risk flags, Macro > Markets & FX and the Morning workspace say `CALM` (0 of 5 stress flags). (dup of B05-109) | CONTRADICTION | FREE | FIXED |
| BX-002 | A2: Markets > Pair (Rates card, desk view, What drives this); Currencies (map, USD card, pop-up, scorecard hover); Today; Chain; Macro > Rates & central banks, Curve & yields | The Fed policy rate is printed five ways: `4.00-4.25%`, `4.125%`, `4.13%`, `400bps - 425bps` / `4-4.25%`, and `4.14%` (a different series dated 24 Dec, called "policy rate" in the analyst text and on Chain > Global read). (dup of B04-060, B06-039) | CONTRADICTION | FREE | FIXED |
| BX-003 | A3: Markets > World > World monitor; Markets > Pair > Rates; Currencies > EUR pop-up; Today; Macro > Curve & yields; Macro > Credit & liquidity | The euro 2-year yield is `3.02%` (24 Dec, marked STALE) on six panels while Macro > Credit & liquidity holds `3.07%` for 28 Dec; the 2-year gap to the US (`-182.8bp`) is built on the old 3.02. On Deep dive the Rates card and the fair value card show the two gaps side by side (`-182.8bp` / `-1.78`, `-1.67pp` / `-1.71`). (gap part dup of B04-109) | CONTRADICTION | FREE | FIXED |
| BX-004 | A4: Markets > Insight > Economies; Markets > Pair > What drives this; Currencies pop-ups; Macro > Economy; Macro > Rates & central banks; Calendar | Macro prints come from two sources with no label outside Insight: UK GDP `0.74%` against `0.6%`; NZ GDP `0.60%` against `0.3%`; euro CPI `3.6 / 3.63%` against `3.7%`; Swiss CPI `1.5 / 1.48%` against `1.4%`. (dup of B05-126, B06-077, B06-087, B06-092, B06-099, B06-121) | CONTRADICTION | FREE | LABELLED |
| BX-005 | A5: Markets > Insight > Economies (CHF tile); Currencies > CHF pop-up; Macro > Economy; Macro > Rates & central banks > Taylor rule | Swiss unemployment is `5.3%` on the Insight CHF tile (OECD harmonised, not labelled there) and `3.1%` on the CHF pop-up and the Economy table and grid: 2.2 points apart. | CONTRADICTION | FREE | FIXED |
| BX-006 | A6: Markets > Insight > Economies (JPY tile); Currencies > JPY pop-up; Macro > Economy; Taylor rule | Japan unemployment is `2.4%` (Oct) on the Insight tile and Taylor rule while the pop-up, table and grid show `2.5%` (Nov, released 24 Dec): the OECD series is a month behind. | STALE | FREE | FIXED |
| BX-007 | A7: Markets > Insight > Economies; Markets > Pair; Currencies pop-ups; Macro > Economy (eight economies, grid, headline word) | US Q3 GDP is `1.05%` q/q on the eight-economies table and `4.3%` q/q annualised on the grid and headline word of the same tab (both units are printed); the euro area likewise `0.4% q/q` against `1.3% y/y`. | MISLEADING | FREE | FIXED |
| BX-008 | A8: Currencies > What's priced vs what the desk thinks; AUD card; Macro > Rates & central banks; Today | The RBA's 12-month priced path is `-46bp` on Currencies and four Rates panels, `-47bp` on Meeting by meeting, and `-46.5` on Rates overnight: one -46.5 rounded two ways. | CONTRADICTION | FREE | FIXED |
| BX-009 | A9: Markets > River > Book; Markets > Assets cards; Markets > Monitor; Markets > Pair > The call; Currencies pop-ups; Today | Nine markets are `FLAT / NO CALL` on the call panels yet long or short in River > Book: `SHORT EURAUD`, `LONG NZDJPY`, `SHORT EURNZD`, `LONG AUDCHF`, `SHORT GBPAUD`, `LONG NZDCHF`, `LONG NQ`, `LONG UK100`, `SHORT COPPER` (today's call against open swing-book trades). (NQ part dup of B04-219) | CONTRADICTION | FREE | FIXED 2026-12-31 (not a clash: trades from earlier days still held; the view is named Open trades and its first line says so) |
| BX-010 | A10: World stress strip; Markets > Pair > What drives this (full); Currencies > USD pop-up; Macro > Credit & liquidity | The dollar basis in the 06:52 analyst text differs from the live strip: EUR `-3.2bp` against `-2.3bp`; CHF `-38.9` against `-37.2`; GBP `5.1` against `4 / 4.4`; JPY `-10.8` against `-11` (text written earlier than the strip; classed as drift). | STALE | FREE | FIXED |
| BX-011 | A11: Markets > Pair > NOW block and What drives this; Currencies > JPY pop-up; Positioning > Retail crowd | Retail positioning in USD/JPY is `65%` long (Pair NOW block; 66% on Positioning) against `99.4% long USD` in the analyst text and JPY pop-up: too far apart to be drift, probably a wrong field in the desk sentence. (dup of B04-024, B06-072) | CONTRADICTION | FREE | FIXED |
| BX-012 | A12: Markets > Pair > desk view; Markets > Insight (Unusual now, Risk flags); Macro > Markets & FX; Today; Options; Record | VIX "now" is `14.82` on Macro > Markets & FX's fear complex (its data stopped at 24 Dec) while the Pair desk view, Insight and seven other panels show `15.43`. | STALE | FREE | FIXED |
| BX-013 | A13: Markets > World > World monitor; Currencies > What's priced vs what the desk thinks; Macro > Rates & central banks; Data status | The same 17 Dec UK curve is `6 TRADING DAYS OLD` on World monitor, `12 DAYS OLD` on the Currencies BoE row and `11 DAYS AGO` in a Rates fold: trading days against calendar days, and two calendar counts. | CONTRADICTION | FREE | FIXED |
| BX-014 | A14: Markets > Assets > Vol clock; Markets > Deep dive > Context > Global Read; Options > S/R zones; OI Replay | One day's size has three figures: EUR/USD `0.31%` (Vol clock, before the event adjustment, not said), `0.29%` (S/R zones, after) and `0.46%` (Global Read "range", a high-low range); Gold `1.26%`, `1.18%`, `1.76%`. (related to B04-148) | CONTRADICTION | FREE | LABELLED |
| BX-015 | A15: Chain > The chain, today; Markets > Insight > Cross-asset; Macro > Rates & central banks | The Chain says `US 10Y yield no data` over 5 days while Insight > Cross-asset shows US 10-year `+6bp` over 5 sessions (2-year +4bp, real 10-year +3bp). | CONTRADICTION | FREE | FIXED |
| BX-016 | A16: Markets > Pair > Level ladder; Markets > Chart; Markets > Assets cards; Markets > Insight > Level engine; Options > Live gamma chart | The Pair ladder and Asset card use the "chosen forecast" lines (EUR/USD high p75 `1.07091`) while the Chart and the Options gamma chart use "best per line" (`1.07151`); the Asset card and gamma chart do not say which set they draw. (dup of B04-031) | CONTRADICTION | FREE | FIXED |
| BX-017 | A17: Markets > Monitor > table (SILVER row); Record > Calls > The calls against the tape | Monitor says the next release for silver is `USD FOMC Meeting Minutes, 33 hours` while Record says `NEXT HIGH-IMPACT RELEASE none in 48h`. | CONTRADICTION | FREE | FIXED |
| BX-018 | A18: Currencies > USD pop-up; Markets > Pair > Rates; Chain; Macro > Rates & central banks | US 10-year minus CPI is `1.31%` on the USD pop-up's bar and `1.24%` on its chip, the Pair Rates card and elsewhere (28 Dec close against the November monthly average; neither says which). (dup of B06-058) | CONTRADICTION | FREE | FIXED |
| BX-019 | A19: Currencies > G10 factor scorecard hover; Chain > Global read | Speculator positioning in the dollar is the `63rd` percentile on the Currencies scorecard hover and `82` on Chain > Global read: two definitions, same report date, same label. | CONTRADICTION | FREE | FIXED |
| BX-020 | A20: Markets > Pair > What drives this; Markets > Pair > Rates card | On one Pair page the EUR/USD policy gap is `-137bp` in the text and `-1.38pp` on the Rates card; USD/JPY `262bp` against `2.63pp`: 137.5 and 262.5 rounded two ways. | CONTRADICTION | FREE | FIXED |
| BX-021 | A21: Markets > Assets > EURUSD card; Markets > Pair > NOW block | "Touched the day's open" gives a `21%` chance of a big next hour on the Assets card (09:32) and `38%` on the Pair NOW block (09:36); too far apart for four minutes unless bucketed, the reviewer is unsure. | CHECK | FREE | NOT A FAULT 2026-12-31 (one feed; two different touches, 09:32 and 09:36, each with its own time) |
| BX-022 | A22: Currencies > What's priced vs desk folds, cards, pop-ups; Markets > Insight > Economies; Today map; Macro > Rates & central banks | The analyst quotes say `HAWKISH` where every chip says `NEUTRAL`, and two scores differ: BoE `0.35, HAWKISH` against `NEUTRAL 0.35`; BoC `0.60` against `0.45`; SNB `0.30` against `0.45`; RBA minutes `-0.15, MIXED` against statement `HAWKISH 0.55`. (dup of B06-027, B06-028, B06-029, B06-030, B06-076, B06-098, B06-105) | CONTRADICTION | FREE | FIXED |
| BX-023 | A23: Currencies > G10 factor scorecard; Currency cards | The desk-run card sentences (frozen at 06:52) disagree with the live scorecard: AUD composite `+0.24` against `0.0`; USD rates momentum `+0.79` against `+0.9`. (dup of B06-015, B06-016) | CONTRADICTION | FREE | FIXED |
| BX-024 | A24: Currencies > USD pop-up and scorecard hover; Today > Rates overnight | The US 2-year's 20-day change is `+16bp` on Rates overnight and the scorecard hover and `+11 bp` in the USD pop-up's desk sentence. (dup of B06-061, B04-059) | CONTRADICTION | FREE | FIXED |
| BX-025 | A27: Markets > Insight > Economies (GBP tile); Macro > Economy > eight economies; Calendar & News | UK average earnings for the 15 Dec release are `3.3%` on the Insight tile, the Economy table and the calendar grid, and `3.4%` on Calendar > After the print. | CONTRADICTION | FREE | FIXED |
| BX-026 | A28: Options > Levels > Level orders; Markets > Pair > Options card | Option-wall ranks changed inside one morning on Options (EUR/USD `put wall 2 at 1.0641` at 10:01, `put wall 1 at 1.0665` at about 11:00; gold put wall 2 `3587.0` then `3537`) though the book is one 06:45 capture; the Pair Options card held the gold put wall at 3586.69-3587.02 all morning. Reviewer unsure of the cause. | CHECK | FREE | FIXED |
| BX-027 | X1: Macro > Rates & central banks > The Fed path against the yields; Markets > Pair > Rates; Currencies > USD pop-up | "5D" and "20D" mean sessions in one part of the Fed path panel (`2Y +4bp`, `+16bp`) and calendar days in another (`2Y -1bp`, `+11bp`); this is the source of the `+11 bp` in the USD pop-up, while the Pair Rates card holds the session figures. | CONTRADICTION | FREE | FIXED |
| BX-028 | X2: Markets > Deep dive > Context (Gold) > Precedent; Macro > Markets & FX > Chain; Chain | Gold's "20 sessions" move is `-1.6%` (to 28 Dec) on one chain row and `+1.3%` (to 24 Dec) on the next, because a link whose other leg last printed 24 Dec is measured to 24 Dec; the same for copper and bitcoin. (dup of B04-156) | CONTRADICTION | FREE | LABELLED |
| BX-029 | X3: Markets > Deep dive > Carry against vol; Options > Vol & structure; Options > The read; Macro > Markets & FX | The risk reversal has opposite signs: EUR/USD `-0.71` (RR 1M, Deep dive and two other panels) against `+2.35` on Options > The read; Gold `-1.09` against `+0.55`: a different sign convention and wing definition. (dup of B04-086) | CONTRADICTION | FREE | FIXED |
| BX-030 | X5: Markets > Chart; Markets > Pair > Options card; Currencies pop-ups; Options | "Gamma flip" has three to five prices per market: EUR/USD `1.07391` (Chart), `1.0661` (today), `1.0994` (Pair card, called just "flip" in a Currencies driver); Gold `3620.45` and `3643.51` (Chart), `3633.3` (Pair card), `3590.1`; and the "GEX flip" row on Options > Dealers reads `3647.8` against 3643.4-3643.7 elsewhere. (dup of B04-082, B04-190) | CONTRADICTION | FREE | FIXED |
| BX-031 | X6: Markets > World > World monitor; Markets > Insight > Cross-asset and Gold; Chain; Trader's read | Two series are both shown as "Dollar": the Fed broad index `-0.27%` / `-0.3%` (to 24 Dec) and the DXY `+0.29%` (28 Dec); over 20 sessions `+1.0%` against `+2.3%`. (World monitor part dup of B03-145) | CONTRADICTION | FREE | LABELLED |
| BX-032 | X9: Currencies > EUR and CHF pop-ups; Markets > Pair; Macro | The EUR pop-up's 10-year is `3.3` (a November monthly value) against `3.33%` (28 Dec) on the Pair analysis and Macro panels; the CHF pop-up's `0.58` is also monthly, while the USD pop-up uses the daily figure. (dup of B06-095) | STALE | FREE | FIXED |

## Counts

Per slice:

| Slice | Rows |
|---|---|
| fr03 Markets > Assets, Monitor, World (B03) | 169 |
| fr04 Markets > Pair, Deep dive, Chart, River (B04) | 239 |
| fr05 Markets > Correlations & hedges, Insight (B05) | 175 |
| fr06 Currencies, Macro > Economy (B06) | 194 |
| Slice rows | 777 |
| Cross-tab contradictions (BX) | 32 (16 marked as duplicates or part-duplicates of a slice row, 1 as related; 15 new) |
| All rows | 809 |

Per Kind:

| Kind | B03 | B04 | B05 | B06 | BX | Total |
|---|---|---|---|---|---|---|
| WRONG | 5 | 7 | 10 | 11 | 0 | 33 |
| CONTRADICTION | 9 | 23 | 17 | 27 | 25 | 101 |
| STALE | 4 | 7 | 2 | 14 | 4 | 31 |
| MISLEADING | 13 | 13 | 10 | 13 | 1 | 50 |
| BROKEN | 3 | 7 | 5 | 4 | 0 | 19 |
| WORDING | 17 | 29 | 28 | 22 | 0 | 96 |
| LAYOUT | 28 | 32 | 36 | 27 | 0 | 123 |
| MISSING | 62 | 87 | 48 | 59 | 0 | 256 |
| MOVE | 17 | 18 | 16 | 14 | 0 | 65 |
| CHECK | 11 | 16 | 3 | 3 | 2 | 35 |
| Total | 169 | 239 | 175 | 194 | 32 | 809 |

Data: FREE 760, PAID LATER 8 (B03-058, B03-077, B04-090, B05-154, B05-155, B06-034, B06-145, B06-160), `-` 41.


# Desk Terminal review 2026-12-29: issue list C (slices fr07 to fr10)

Source: `fr07` to `fr10` panel records and summaries, and `cross-conflicts.md`, in this folder. One row per issue the reviewers named. A suggested fix that only repairs a fault already listed is written into that fault's row; a suggestion for something new has its own row (Kind MISSING or MOVE). Every row is OPEN.

Kinds: WRONG, CONTRADICTION, STALE, MISLEADING, BROKEN, WORDING, LAYOUT, MISSING, MOVE, CHECK. Data: FREE, PAID LATER, or `-`.

## fr07 Macro > Credit & liquidity, Markets & FX

| ID | Where | Issue | Kind | Data | Status |
|---|---|---|---|---|---|
| C07-001 | Macro > Credit & liquidity > Jump to row | The chip reads "Dollar basis plus expected rate move" while the card it opens is titled "...rate moves". | WORDING | FREE | FIXED |
| C07-002 | Macro > Credit & liquidity > Jump to row | "Credit & liquidity" is the name of the page and also of one chip (which lands on the summary sentence plus four cards); reviewer suggests renaming the chip "Stress index, Baa, global liquidity". | WORDING | FREE | FIXED |
| C07-003 | Macro > Credit & liquidity > Jump to row | The "World economies ... open" promo link above the chips belongs to the Economy section, not here. | MOVE | FREE | FIXED |
| C07-004 | Macro > Credit & liquidity > The headline word | US high yield is "at the 91st percentile of its 36-month range" here and "3Y PCT 92" on the Credit spreads card of the same page. | CONTRADICTION | FREE | FIXED |
| C07-005 | Macro > Credit & liquidity > The headline word | US credit is described four ways in one section: "EASING" (green, here), "WIDE VS 1 YEAR" (amber, Credit spreads and the World stress tile), "EASIER THAN THE PAST YEAR" (Credit Stress Index) and "credit is not simply easier" (summary sentence); reviewer suggests one phrase such as "WIDE, NARROWING" used everywhere. | CONTRADICTION | FREE | FIXED |
| C07-006 | Macro > Credit & liquidity > The headline word | The liquidity line prints "Fed adding adding" (the word twice). | WORDING | FREE | FIXED |
| C07-007 | Macro > Credit & liquidity > The headline word | The credit half carries no date (the high-yield print is 24 Dec) while the liquidity half is dated 24 Dec. | MISSING | FREE | FIXED |
| C07-008 | Macro > Credit & liquidity > The headline word | "HY -24bp over 20d" is shown without the level; reviewer wants "353bp, 24 Dec" beside it. | MISSING | FREE | FIXED |
| C07-009 | Macro > Credit & liquidity > The headline word | The card partly repeats the World stress tiles directly above the pills (credit, dollar funding and Fed liquidity tiles). | MOVE | FREE | NOT A FAULT |
| C07-010 | Macro > Credit & liquidity > The plumbing read | "Largest in the last 20 sessions $22bn on 1 Dec (month-end)": 1 December is the first day of the month, not month-end (should say month-turn). | WRONG | FREE | FIXED |
| C07-011 | Macro > Credit & liquidity > The plumbing read | The card says "data to 2026-12-28" but its lead number (SOFR less IORB +7bp) is from 24 Dec, and the "8 of the last 10 sessions" window is not dated across Christmas. | MISLEADING | FREE | FIXED |
| C07-012 | Macro > Credit & liquidity > The plumbing read | "The reverse repo pot holds $0.85bn, used up since Jan 2026" reads oddly (holds, yet used up). | WORDING | FREE | FIXED |
| C07-013 | Macro > Credit & liquidity > The plumbing read | The panel repeats the Dollar plumbing table at the bottom of the page (same figures, different layout) and the headline word's liquidity half. | MOVE | FREE | FIXED |
| C07-014 | Macro > Credit & liquidity > The plumbing read | No "year-end watch" line: SOFR less IORB and the emergency repo tap on the last three year-ends against now (data is held). | MISSING | FREE | WISH: Year-end comparison is timely but specialist, and needs a new block. |
| C07-015 | Macro > Credit & liquidity > The plumbing read | No 60-session SOFR less IORB bar strip with month-end days marked, so "calendar or not" is only read, not seen. | MISSING | FREE | WISH: A new chart; month-end is already said in words. |
| C07-016 | Macro > Credit & liquidity > Summary sentence ("The credit measures disagree...") | The sentence is undated, while the cards it quotes are dated 23 to 25 Dec. | MISSING | FREE | FIXED |
| C07-017 | Macro > Credit & liquidity > Summary sentence | It is one 90-word paragraph with no emphasis. | LAYOUT | FREE | FIXED |
| C07-018 | Macro > Credit & liquidity > Summary sentence | It is the caveat to the headline word but sits under the plumbing read; it should sit directly under the headline word. | MOVE | FREE | FIXED |
| C07-019 | Macro > Credit & liquidity > Summary sentence | It does not say why the two credit families disagree (Moody's Baa against ICE spreads) or which family the desk treats as the credit read. | MISSING | FREE | FIXED |
| C07-020 | Macro > Credit & liquidity > Credit Stress Index | The dial says "as of 2026-12-25", Christmas Day, when neither Moody's yields nor the VIX printed; it will be read as a data fault. | MISLEADING | FREE | FIXED |
| C07-021 | Macro > Credit & liquidity > Credit Stress Index | The VIX leg reads -1.00 (against one year) here and -0.53 (against three years) on the Financial conditions card: two standardised VIX readings on one page. | MISLEADING | FREE | LABELLED |
| C07-022 | Macro > Credit & liquidity > Credit Stress Index | The card does not say the index is untested as a signal. | MISSING | FREE | FIXED |
| C07-023 | Macro > Credit & liquidity > Credit Stress Index | The name promises "credit stress" but a third of the index is the VIX. | MISLEADING | FREE | LABELLED |
| C07-024 | Macro > Credit & liquidity > Credit Stress Index | The three-year chart labels only its max and min: no dates on the x axis, no zero label, no "1 = stretched" threshold line. | LAYOUT | FREE | FIXED |
| C07-025 | Macro > Credit & liquidity > Credit Stress Index | The right column is two paragraphs of small text. | LAYOUT | FREE | FIXED |
| C07-026 | Macro > Credit & liquidity > Credit Stress Index | One index date is shown, not the date of each leg (Moody's lags 2 days, the VIX 1 day). | MISSING | FREE | LABELLED |
| C07-027 | Macro > Credit & liquidity > Credit Stress Index | The ICE spreads card (the stronger credit family on the desk's own account) should come before this card. | MOVE | FREE | FIXED |
| C07-028 | Macro > Credit & liquidity > Credit Stress Index | No ICE-based stress index (HY, IG, CCC z-scores, already held) beside it so both families show on one scale. | MISSING | FREE | WISH: A second stress index is specialist detail. |
| C07-029 | Macro > Credit & liquidity > Baa over the 10-year Treasury | The card reads tight ("20 years 7th" percentile) while the ICE card reads wide (94th percentile of one year) and this card does not say so. | MISLEADING | FREE | LABELLED |
| C07-030 | Macro > Credit & liquidity > Baa over the 10-year Treasury | The "Quality slope, 5 years" label is clipped by its slider (the dot covers the "s"). | LAYOUT | FREE | FIXED |
| C07-031 | Macro > Credit & liquidity > Baa over the 10-year Treasury | The card is not marked tested or untested. | MISSING | FREE | FIXED |
| C07-032 | Macro > Credit & liquidity > Baa over the 10-year Treasury | About 170 px of empty card under the note (stretched to its neighbour's height); reviewer suggests the 20-year line there. | LAYOUT | FREE | FIXED |
| C07-033 | Macro > Credit & liquidity > Baa over the 10-year Treasury | The one-year line has no dates on its x axis. | LAYOUT | FREE | FIXED |
| C07-034 | Macro > Credit & liquidity > Baa over the 10-year Treasury | Could merge with the Stress index card (it is two of that index's three legs in raw units). | MOVE | FREE | FIXED |
| C07-035 | Macro > Credit & liquidity > Baa over the 10-year Treasury | No chart of Baa less 10-year against the ICE BBB spread over three years, which would show the disagreement. | MISSING | FREE | WISH: A new chart on a specialist disagreement. |
| C07-036 | Macro > Credit & liquidity > Global liquidity | "NET LIQUIDITY PCT 67th" here; the Fed liquidity data gives the same series (5,856.3, 23 Dec) a percentile of 24 over five years, and the card states no window for its 67. | CONTRADICTION | FREE | FIXED |
| C07-037 | Macro > Credit & liquidity > Global liquidity | Three liquidity words within one screen: "FALLING" here, "STEADY" on Fed liquidity, "Fed adding" in the plumbing read, and this card's own footnote says "Net liquidity +86bn in 13 weeks"; the card does not say why global falls while the Fed adds (EUR -1.45 and the dollar effect). | CONTRADICTION | FREE | FIXED |
| C07-038 | Macro > Credit & liquidity > Global liquidity | "Cycle +0.32" is not explained anywhere on the card. | WORDING | FREE | FIXED |
| C07-039 | Macro > Credit & liquidity > Global liquidity | The data behind the card carries a regime label "GOLDILOCKS_LATE" that is not shown (and sits against "Stagflation" on Markets & FX). | CHECK | FREE | NOT A FAULT |
| C07-040 | Macro > Credit & liquidity > Global liquidity | Six starred rows (GBP -0.35, CHF +1.39, CAD -1.04, AUD -1.56, NZD -1.56, XAU -1.22) are an assumed beta times the global number, yet look exactly like the four real rows and will be read as a currency call; reviewer suggests folding them under "illustrative, not data" (owner's yes needed). | MISLEADING | FREE | LABELLED |
| C07-041 | Macro > Credit & liquidity > Global liquidity | The chart has no dates and no unit ("standardised" appears only in the footnote). | LAYOUT | FREE | FIXED |
| C07-042 | Macro > Credit & liquidity > Liquidity conditions and the settlement pulse | "Curve (10Y-2Y) -1.75" is a z-score with no level beside it (the 2s10s is about 19bp). | MISSING | FREE | FIXED |
| C07-043 | Macro > Credit & liquidity > Liquidity conditions and the settlement pulse | High-yield spread reads +1.72 here (one-year z) and +1.32 in the Financial conditions hover (HY+IG mean, three years): two standardised credit readings on one page. | MISLEADING | FREE | LABELLED |
| C07-044 | Macro > Credit & liquidity > Liquidity conditions and the settlement pulse | The card shows three inputs to a filter and then says "the gate's own long / short / blocked verdicts ... are not displayed"; a reader cannot act on it. Show the verdict with its test record or fold the card. | MISSING | FREE | LABELLED |
| C07-045 | Macro > Credit & liquidity > Liquidity conditions and the settlement pulse | The settlement pulse is a banked "no effect" result (correlation -0.02, next-day up 50%) and belongs in the Evidence Book view with one line here. | MOVE | FREE | FIXED |
| C07-046 | Macro > Credit & liquidity > Liquidity conditions and the settlement pulse | Three bars and four numbers, then about 280 px of empty card. | LAYOUT | FREE | FIXED |
| C07-047 | Macro > Credit & liquidity > Financial conditions by region | The UK "2Y" column is the 5-year gilt standing in for the 2-year. | WRONG | FREE | LABELLED |
| C07-048 | Macro > Credit & liquidity > Financial conditions by region | Both UK gilt inputs are dated 17 Dec (twelve days old) while the row is dated 24 Dec and is not flagged, against the card's own rule that a part more than a week stale drops out. | STALE | FREE | FIXED |
| C07-049 | Macro > Credit & liquidity > Financial conditions by region | US "Equity +0.17" is red (tighter) while its hover shows the S&P at a z of +1.04: the part is drawdown from the one-year high, so the hover and the sign do not explain each other. | MISLEADING | FREE | FIXED |
| C07-050 | Macro > Credit & liquidity > Financial conditions by region | The US FX part uses a BIS dollar index dated 21 Dec, not marked old. | STALE | FREE | FIXED |
| C07-051 | Macro > Credit & liquidity > Financial conditions by region | The US reads tight (+1.10) while the Credit Stress Index two cards up reads "EASIER THAN THE PAST YEAR". | CONTRADICTION | FREE | LABELLED |
| C07-052 | Macro > Credit & liquidity > Financial conditions by region | Source note prints machine text: "the BIS API was down (stats.bis.org HTTP 503); read from the BIS bulk file instead." | WORDING | FREE | FIXED |
| C07-053 | Macro > Credit & liquidity > Financial conditions by region | The 150-word "How it is built" is a text wall in small grey type. | LAYOUT | FREE | FIXED |
| C07-054 | Macro > Credit & liquidity > Financial conditions by region | "no series" appears six times; free daily V2X, VFTSE and Nikkei VI and a real UK 2-year gilt would fill the cells. | MISSING | FREE | WISH: Needs new volatility and gilt series. |
| C07-055 | Macro > Credit & liquidity > Financial conditions by region | The best summary on the page sits ninth; it should sit second, under the headline word. | MOVE | FREE | FIXED |
| C07-056 | Macro > Credit & liquidity > Financial conditions by region | The six contributions per region are six numbers, not a bar chart. | MISSING | FREE | WISH: A drawing of six printed figures. |
| C07-057 | Macro > Credit & liquidity > Financial conditions by region | No Chicago Fed NFCI as a second US line, though the note cites it as able to say the opposite. | MISSING | FREE | WISH: A second US conditions line needs a new series. |
| C07-058 | Macro > Credit & liquidity > Credit spreads | The card shows no date (all rows are the 24 Dec close). | MISSING | FREE | FIXED |
| C07-059 | Macro > Credit & liquidity > Credit spreads | Every 20D cell is green (narrowing) under an amber "WIDE VS 1 YEAR" chip, with no word joining the two. | MISLEADING | FREE | FIXED |
| C07-060 | Macro > Credit & liquidity > Credit spreads | "US CCC 1336bp" (96th percentile of three years) beside "US HY 353bp" is unremarked; no CCC-less-HY or HY-less-IG dispersion rows. | MISSING | FREE | BUILT 31 Dec |
| C07-061 | Macro > Credit & liquidity > Credit spreads | Sparklines have no scale and the table fills only two thirds of the card width. | LAYOUT | FREE | FIXED |
| C07-062 | Macro > Credit & liquidity > Credit spreads | The card should lead the credit cards, above the Stress index and Baa. | MOVE | FREE | FIXED |
| C07-063 | Macro > Credit & liquidity > Credit spreads | No US high yield against Euro high yield relative row for EUR/USD context. | MISSING | FREE | WISH: A specialist relative row. |
| C07-064 | Macro > Credit & liquidity > Credit spreads | No intraday credit read: spreads are one day late; free HYG/LQD/JNK prices would give one (real-time CDX/iTraxx index levels would need a paid feed). | MISSING | FREE | WISH: Needs live bond-fund prices. |
| C07-065 | Macro > Credit & liquidity > Credit cycle | Units ("points") are in the note, not in the column header. | LAYOUT | FREE | FIXED |
| C07-066 | Macro > Credit & liquidity > Credit cycle | Japan's gap of +5.0 is above the card's own "above +2 is raised" rule but no row is coloured or tagged raised. | MISSING | FREE | FIXED |
| C07-067 | Macro > Credit & liquidity > Credit cycle | Plain number table with the right third empty, no bars or colour: the least terminal-like card on the page. | LAYOUT | FREE | FIXED |
| C07-068 | Macro > Credit & liquidity > Credit cycle | Not a morning read: fold by default with a one-line preview ("Japan the only economy above trend") or move to the Economy country table. | MOVE | FREE | FIXED |
| C07-069 | Macro > Credit & liquidity > Fed liquidity | The card face has no date; dates are only in hovers (23 Dec; reverse repo 28 Dec). | MISSING | FREE | FIXED |
| C07-070 | Macro > Credit & liquidity > Fed liquidity | Treasury cash (TGA) is 900 here (week average) while another feed and the Markets & FX state card carry $877.3bn (daily close); reverse repo 0.85 against 0.9. | CONTRADICTION | FREE | FIXED |
| C07-071 | Macro > Credit & liquidity > Fed liquidity | Reverse repo 4-week change is +0.5 here and +0.6 on Dollar plumbing below. | CONTRADICTION | FREE | FIXED |
| C07-072 | Macro > Credit & liquidity > Fed liquidity | Reverse repo percentile is 10 in this card's data and "14th" on Dollar plumbing; neither window is stated. | CONTRADICTION | FREE | FIXED |
| C07-073 | Macro > Credit & liquidity > Fed liquidity | Chip "STEADY" with net liquidity +27bn in 4 weeks, while the plumbing read says "Fed adding" and the World stress tile says "FED LIQUIDITY NET +26.6BN IN 4W". | CONTRADICTION | FREE | FIXED |
| C07-074 | Macro > Credit & liquidity > Fed liquidity | Sparklines have no scale. | LAYOUT | FREE | FIXED |
| C07-075 | Macro > Credit & liquidity > Fed liquidity | It is the numbers behind steps 1 and 2 of the plumbing read and could be that panel's detail fold. | MOVE | FREE | FIXED |
| C07-076 | Macro > Credit & liquidity > Fed liquidity | The TGA shown is a week average a week late; the free daily Treasury statement is not used. | MISSING | FREE | FIXED |
| C07-077 | Macro > Credit & liquidity > Fed liquidity | No reserves as a share of GDP or bank assets with the "ample" threshold line, which is how desks judge "LOW". | MISSING | FREE | WISH: Needs new series for GDP or bank assets. |
| C07-078 | Macro > Credit & liquidity > Dollar basis plus expected rate moves | The CHF row (-37.2bp) is the only one built on a policy-rate proxy, yet it sets the amber "BEYOND -30BP" state and the "Offshore $ dear" headline word. | MISLEADING | FREE | FIXED |
| C07-079 | Macro > Credit & liquidity > Dollar basis plus expected rate moves | EUR/USD basis moved -24.4bp in five days to -2.3bp; a move that size is more likely a rate-expectation or data step than funding, and the card does not say which. | CHECK | FREE | LATER: does not change the morning read |
| C07-080 | Macro > Credit & liquidity > Dollar basis plus expected rate moves | The card has no date, only "BASIS PULLED 2H AGO". | MISSING | FREE | FIXED |
| C07-081 | Macro > Credit & liquidity > Dollar basis plus expected rate moves | Sparklines have no scale. | LAYOUT | FREE | FIXED |
| C07-082 | Macro > Credit & liquidity > Dollar basis plus expected rate moves | Its content repeats in step 5 of the plumbing read. | MOVE | FREE | FIXED |
| C07-083 | Macro > Credit & liquidity > Dollar basis plus expected rate moves | The basis is not cleaned of the priced rate path the Rates tab already holds. | MISSING | FREE | WISH: New analysis on a specialist measure. |
| C07-084 | Macro > Credit & liquidity > Dollar basis plus expected rate moves | There is no true 3-month basis; that needs 3-month FX swap points (paid, small, IBKR). | MISSING | PAID LATER | PAID LATER |
| C07-085 | Macro > Credit & liquidity > Dollar plumbing | The table has no column headers. | LAYOUT | FREE | FIXED |
| C07-086 | Macro > Credit & liquidity > Dollar plumbing | The change column is 4 weeks for seven rows and 7 days for SOFR less IORB, with nothing on the card saying so. | MISLEADING | FREE | FIXED |
| C07-087 | Macro > Credit & liquidity > Dollar plumbing | The summary line says "swap lines $0.3bn"; its own row says 0.35 and the plumbing read says $0.35bn. | CONTRADICTION | FREE | FIXED |
| C07-088 | Macro > Credit & liquidity > Dollar plumbing | "Foreign banks' net due to head offices 940.1 $bn, 99th pct" carries a green chip "LEVEL", not a state word a reader can interpret, and a green 99th percentile sits beside a red 97th. | WORDING | FREE | FIXED |
| C07-089 | Macro > Credit & liquidity > Dollar plumbing | Bank reserves and leveraged funds both show a change of -13.3 (both real, a coincidence), which looks like a copy error. | MISLEADING | FREE | NOT A FAULT |
| C07-090 | Macro > Credit & liquidity > Dollar plumbing | Row dates run from 16 Dec to 28 Dec and are shown only in hovers. | STALE | FREE | FIXED |
| C07-091 | Macro > Credit & liquidity > Dollar plumbing | The first-line summary is a dense run-on sentence. | WORDING | FREE | FIXED |
| C07-092 | Macro > Credit & liquidity > Dollar plumbing | Duplicates the plumbing read (same numbers); make this table the plumbing read's detail fold. | MOVE | FREE | FIXED |
| C07-093 | Macro > Credit & liquidity > Dollar plumbing | No general-collateral / tri-party repo rate or SOFR 99th percentile (NY Fed, free, daily), the standard year-end stress pair. | MISSING | FREE | WISH: Needs a new New York Fed series. |
| C07-094 | Macro > Credit & liquidity > Global bank credit · BIS | "Dollar borrowers by country" lists the United States first at $8,806bn under a "cross-border" heading, with no explanation. | MISLEADING | FREE | FIXED |
| C07-095 | Macro > Credit & liquidity > Global bank credit · BIS | The chip "FAST" is not defined. | WORDING | FREE | FIXED |
| C07-096 | Macro > Credit & liquidity > Global bank credit · BIS | No test status is given on the card. | MISSING | FREE | FIXED |
| C07-097 | Macro > Credit & liquidity > Global bank credit · BIS | The right half and the bottom 190 px are empty; a ten-year growth line for the dollar and yen series would fill it. | LAYOUT | FREE | FIXED |
| C07-098 | Macro > Credit & liquidity > Global bank credit · BIS | Duplicates the Money globe's "Bank credit" layer and the linked Bank credit page; fold with a one-line preview. | MOVE | FREE | FIXED |
| C07-099 | Macro > Markets & FX > section (page level) | The World stress strip and the 736 px Money globe sit above every Macro section, so the first Markets & FX card starts 1,180 px down and the landing view at 1500 x 1000 shows no Markets & FX content. | LAYOUT | FREE | FIXED |
| C07-100 | Macro > Markets & FX > section (page level) | The page is 18,900 px tall with every fold open and about 14,000 px as it loads. | LAYOUT | FREE | FIXED |
| C07-101 | Macro > Markets & FX > section (page level) | The live layer's 90-second re-draw closes the "Research" folds and the state rows the reader had opened. | BROKEN | FREE | FIXED |
| C07-102 | Macro > Markets & FX > section (page level) | VIX is 14.82 (close 24 Dec) on the fear complex and 15.4 / 15.43 (close 28 Dec) on the state rows, the Risk state and the Seven lenses of the same page. | CONTRADICTION | FREE | FIXED |
| C07-103 | Macro > Markets & FX > Jump to row | Three chips are all labelled just "Research" (the range-lines audit, the SKEW break and the trend basket). | WORDING | FREE | FIXED |
| C07-104 | Macro > Markets & FX > Jump to row | Chips are cut at 36 characters: two read "Commodity currencies ..." and look the same, and "How tightly the markets are moving t" is cut mid-word. | WORDING | FREE | FIXED |
| C07-105 | Macro > Markets & FX > Jump to row | "Live layer price-based, live" runs the tag into the chip name. | WORDING | FREE | FIXED |
| C07-106 | Macro > Markets & FX > Jump to row | The row is one line 2,902 px wide in a 1,346 px box; at 1500 px it stops at "Commodi" with no arrow or fade to show eleven more chips. Wrap to two rows or pin it with a fade. | LAYOUT | FREE | FIXED |
| C07-107 | Macro > Markets & FX > Jump to row | On a page this long the row is not pinned to the top of the viewport. | LAYOUT | FREE | NOT A FAULT |
| C07-108 | Macro > Markets & FX > Jump to row | Chips are not grouped (State, Regime, Vol, Live, Value, Commodities, Options, Research). | MISSING | FREE | FIXED |
| C07-109 | Macro > Markets & FX > The state of the market (card) | The dates in the right column run from "to 23 Dec" to "to 29 Dec" across the eight rows. | STALE | FREE | FIXED |
| C07-110 | Macro > Markets & FX > The state of the market (card) | The opened parts of the rows use only the left 70% of the card. | LAYOUT | FREE | FIXED |
| C07-111 | Macro > Markets & FX > The state of the market (card) | There is no "The dollar" row (broad dollar 20-session move and what is driving it), though half the rows quote the dollar. | MISSING | FREE | NOT NEEDED: The dollar's home is Currencies (t/dollarView.js:29); a second copy repeats it. |
| C07-112 | Macro > Markets & FX > The state of the market > Risk appetite | "VIX 15.4" here against 14.82 on the fear complex lower on the page (an older close). | CONTRADICTION | FREE | FIXED |
| C07-113 | Macro > Markets & FX > The state of the market > Risk appetite | VIX is "15th percentile of the year" here and "20th percentile of five years" on the fear complex: two percentiles, each shown without the other. | MISLEADING | FREE | LABELLED |
| C07-114 | Macro > Markets & FX > The state of the market > Risk appetite | Five S&P 500 20-day figures inside one card: "+0.4%" (risk score input, 20 daily bars with Sunday evenings counted), "+1.7%" (the site's figure), SPY "+1.4%", and "+2.9%" (to 24 Dec) and "+1.7%" (to 28 Dec) in the chain row; make the score's input 20 sessions and print one figure. | CONTRADICTION | FREE | LABELLED |
| C07-115 | Macro > Markets & FX > The state of the market > Shares against bonds, 20 days | One row of data sits under a 110-word note. | LAYOUT | FREE | FIXED |
| C07-116 | Macro > Markets & FX > The state of the market > Shares against bonds, 20 days | No one-year line of the 20-day stock-bond correlation with the plus or minus 0.3 bands. | MISSING | FREE | WISH: A new one-year chart. |
| C07-117 | Macro > Markets & FX > The state of the market > Central banks | The BoE pricing ("54% of a 25bp hike") is from 17 Dec, twelve days old (flagged in amber). | STALE | FREE | LABELLED |
| C07-118 | Macro > Markets & FX > The state of the market > Central banks | RBNZ shows "not held: no priced next meeting"; no pricing and no reason given. | MISSING | FREE | NOT NEEDED: No source exists, and the reason is given at js/terminal/cbPricingCore.js:221. |
| C07-119 | Macro > Markets & FX > The state of the market > Central banks | The row's probabilities were not compared with the Rates tab by the reviewer. | CHECK | FREE | NOT A FAULT |
| C07-120 | Macro > Markets & FX > The state of the market > Central banks | No 5-session change in each bank's probability (which bank is being repriced). | MISSING | FREE | WISH: The 1-day, 1-week and 4-week changes are already on Rates. |
| C07-121 | Macro > Markets & FX > The state of the market > Cash and funding | The state reads "Tight, since 24 Dec" beside "to 23 Dec": the state changed after the date the row says its data runs to. | CONTRADICTION | FREE | FIXED |
| C07-122 | Macro > Markets & FX > The state of the market > Cash and funding | "RRP $0.85bn (10th pct: buffer gone)" here against "14th pct" on Dollar plumbing in the Credit section. | CONTRADICTION | FREE | FIXED |
| C07-123 | Macro > Markets & FX > The state of the market > Cash and funding | "Treasury General Account (daily close) $877.3bn" here against 900 (week average) on Fed liquidity: two numbers for the TGA. | CONTRADICTION | FREE | FIXED |
| C07-124 | Macro > Markets & FX > The state of the market > Cash and funding | The row is dense sentences and does not link to the plumbing read in the Credit section. | MISSING | FREE | LABELLED |
| C07-125 | Macro > Markets & FX > The state of the market > Scheduled events | "next 5 sessions 1 high-impact events" and "next 20 sessions 1 high-impact events" are the same event: the calendar is held only to 1 Jan 2027, so the 20-session count is blind (a payrolls and a CPI fall inside it). Extend with rule-based expected dates marked "date expected". | MISLEADING | FREE | FIXED |
| C07-126 | Macro > Markets & FX > The state of the market > Scheduled events | The row does not name the event it counts or its time (the ticker shows "FOMC Meeting Minutes · Wed 19:00"). | MISSING | FREE | FIXED |
| C07-127 | Macro > Markets & FX > The state of the market > Scheduled events | "1 high-impact events" (grammar). | WORDING | FREE | FIXED |
| C07-128 | Macro > Markets & FX > The state of the market > Volatility | SPX500 is at the 84th percentile of its year for expected move while the VIX is at the 15th percentile of its year, on the same card, unexplained. | CONTRADICTION | FREE | LABELLED |
| C07-129 | Macro > Markets & FX > The state of the market > Volatility | The row is identical to "The forecaster's volatility" card in the fear complex (same names, same numbers); keep one. | MOVE | FREE | FIXED |
| C07-130 | Macro > Markets & FX > The state of the market > Volatility | 16 identical rows "NN out of 100" with no bars. | LAYOUT | FREE | FIXED |
| C07-131 | Macro > Markets & FX > The state of the market > Volatility | The expected move itself (pips or %) is not shown beside the percentile. | MISSING | FREE | FIXED |
| C07-132 | Macro > Markets & FX > The state of the market > The chain of usual links | "20 too quiet to judge" includes three rows the table itself labels "Not measured" (term premium to 10Y, 18 Dec; gilt gap to pound, 17 Dec; bund gap to euro). | WRONG | FREE | FIXED |
| C07-133 | Macro > Markets & FX > The state of the market > The chain of usual links | Rows end on different dates so one quantity carries several values: Nasdaq "+4.7%" (28 Dec) and "growth stocks +6.9%" (24 Dec); broad stocks "+2.9%" and "+1.7%"; the fear gauge -12.0, -13.5 and -8.3; inflation pricing +2bp and +3bp. | CONTRADICTION | FREE | LABELLED |
| C07-134 | Macro > Markets & FX > The state of the market > The chain of usual links | Gold's 20-session change is "-1.6%" (to 28 Dec) in one row and "+1.3%" (to 24 Dec) in another: the sign flips inside one table. | CONTRADICTION | FREE | LABELLED |
| C07-135 | Macro > Markets & FX > The state of the market > The chain of usual links | "dollar +1.0%" (24 Dec) looks small against euro -2.4%, pound -2.7%, AUD -1.7% and USD/JPY +1.8%; flagged for a check, not verified. | CHECK | FREE | NOT A FAULT |
| C07-136 | Macro > Markets & FX > The state of the market > The chain of usual links | "bund gap to euro: Not measured: — and -2.4%" on a day when the Bund 10-year prints elsewhere on the page (3.33, 28 Dec). | BROKEN | FREE | NOT A FAULT |
| C07-137 | Macro > Markets & FX > The state of the market > The chain of usual links | 35 text rows; the one broken link is not coloured and the 20 quiet rows are not folded or greyed. | LAYOUT | FREE | FIXED |
| C07-138 | Macro > Markets & FX > The state of the market > The chain of usual links | The detail repeats the Chain tab. | MOVE | FREE | NOT A FAULT |
| C07-139 | Macro > Markets & FX > The state of the market > Signal or noise | The row is headed "to 28 Dec" but its "Clearest" market, GBP/USD, is dated 17 Dec (twelve days old) and USD/CHF 30 Nov. | STALE | FREE | FIXED |
| C07-140 | Macro > Markets & FX > The state of the market > Signal or noise | The 14-row list exactly duplicates the first columns of the card directly below; keep the sentence, drop the list. | MOVE | FREE | NOT A FAULT |
| C07-141 | Macro > Markets & FX > Signal or noise (card) | Rows end on five different dates (30 Nov; 17, 23, 24, 28 Dec); only USD/CHF is marked "old", GBP/USD and FTSE (17 Dec) are not. | STALE | FREE | FIXED |
| C07-142 | Macro > Markets & FX > Signal or noise (card) | The row "US 10-year note (price)" gives its move as "-14.0 bp" of yield under a price label. | WRONG | FREE | FIXED |
| C07-143 | Macro > Markets & FX > Signal or noise (card) | The same row's "led by" says "Falls on days the S&P 500 rises" without saying whether that is the price or the yield. | MISLEADING | FREE | FIXED |
| C07-144 | Macro > Markets & FX > Signal or noise (card) | "S&P 500 -4.9%" and "Nasdaq -9.1%" over 63 sessions sit under "+1.7%" and "+4.7%" over 20 sessions with nothing saying it was a fall then a recovery. | MISLEADING | FREE | LABELLED |
| C07-145 | Macro > Markets & FX > Signal or noise (card) | Two long footnotes. | LAYOUT | FREE | FIXED |
| C07-146 | Macro > Markets & FX > Signal or noise (card) | The "led by" cell does not carry the driver's own move ("the dollar, +x% over 63 sessions"). | MISSING | FREE | WISH: One more figure in a specialist table. |
| C07-147 | Macro > Markets & FX > Has this happened before? (analogue days) | The card has no title of its own (it opens with "JUDGED ON"; the title is a strip above). | LAYOUT | FREE | FIXED |
| C07-148 | Macro > Markets & FX > Has this happened before? (analogue days) | No date for "today" (the match is undated). | MISSING | FREE | FIXED |
| C07-149 | Macro > Markets & FX > Has this happened before? (analogue days) | The only outcome shown is the S&P 500, on an FX desk; no outcomes for the dollar, EUR/USD, gold or the 10-year. | MISSING | FREE | WISH: New analysis for more outcomes. |
| C07-150 | Macro > Markets & FX > Has this happened before? (analogue days) | Two paragraphs and a chip row with no chart; no strip plot of the eight outcomes against the all-days distribution. | MISSING | FREE | WISH: A new chart. |
| C07-151 | Macro > Markets & FX > Has this happened before? (analogue days) | It says itself it "has told you nothing extra" yet sits third on the page above the regime and vol blocks; fold by default. | MOVE | FREE | FIXED |
| C07-152 | Macro > Markets & FX > Has this happened before? > lenses "Equities and fear" and "Credit" | The two lenses return nearly the same eight dates (they share three of four inputs): one lens shown twice; merge. | MOVE | FREE | WISH: Merging two lenses is tidying. |
| C07-153 | Macro > Markets & FX > Has this happened before? > lenses "Equities and fear" and "Credit" | "higher 8 times and lower 0" and eight green chips are in bold before the grey caveat "Read that as ONE observation, not 8." | MISLEADING | FREE | FIXED |
| C07-154 | Macro > Markets & FX > Where the market is: summary sentence | "0 of 5 flags on" while the Risk state card draws six flag chips (one is not wired). | CONTRADICTION | FREE | FIXED |
| C07-155 | Macro > Markets & FX > Where the market is: summary sentence | "Stagflation" sits two screens under "Risk-on" and "Growth relief": three labels pulling different ways, not reconciled. | CONTRADICTION | FREE | LABELLED |
| C07-156 | Macro > Markets & FX > Where the market is: summary sentence | "2 in the active one" does not name the two active markets. | MISSING | FREE | FIXED |
| C07-157 | Macro > Markets & FX > Where the market is: summary sentence | One 60-word sentence. | LAYOUT | FREE | FIXED |
| C07-158 | Macro > Markets & FX > US growth × inflation: levels now | Neither input (GDPNow 0.8%, core CPI nowcast 2.9%) is dated. | MISSING | FREE | FIXED |
| C07-159 | Macro > Markets & FX > US growth × inflation: levels now | The liquidity data carries a regime "GOLDILOCKS_LATE" for the same day this card says "STAGFLATION" (not shown in this slice). | CONTRADICTION | FREE | NOT A FAULT |
| C07-160 | Macro > Markets & FX > US growth × inflation: levels now | Axis labels are tiny. | LAYOUT | FREE | FIXED |
| C07-161 | Macro > Markets & FX > US growth × inflation: levels now | No 12-month trail of dots on the quadrant (direction of travel). | MISSING | FREE | WISH: A new trail on a folded chart. |
| C07-162 | Macro > Markets & FX > US growth × inflation: levels now | No quadrant for the euro area, UK and Japan, on an FX desk. | MISSING | FREE | WISH: Needs three more economies' series. |
| C07-163 | Macro > Markets & FX > Correlation regime | Togetherness reads three ways: "NORMAL" (mean abs correlation 0.29) here, "HIGH" (0.63, 82nd percentile) on Correlation of the majors, and 62.7 at the "86th percentile" on the connectedness dial; merge into one block saying which to size with. | CONTRADICTION | FREE | LABELLED |
| C07-164 | Macro > Markets & FX > Correlation regime | The dial's number (-0.05) has no unit (it is a z-score). | MISSING | FREE | FIXED |
| C07-165 | Macro > Markets & FX > Correlation regime | The card is undated. | MISSING | FREE | FIXED |
| C07-166 | Macro > Markets & FX > Correlation regime | 150 px of empty card. | LAYOUT | FREE | FIXED |
| C07-167 | Macro > Markets & FX > Correlation regime | No effective number of independent bets across the 29 markets (the number a trader sizes with). | MISSING | FREE | WISH: A count of independent bets is specialist; the clusters are said in words on Correlations. |
| C07-168 | Macro > Markets & FX > Risk state | Chip values have no units or thresholds ("-18" is bp over 5 prints, "0.12" is % over 5 observations; only in hovers). | MISSING | FREE | FIXED |
| C07-169 | Macro > Markets & FX > Risk state | Bond vol (MOVE) is "74th" percentile of one year here and "29th percentile of five years" on the fear complex, each shown without the other. | CONTRADICTION | FREE | LABELLED |
| C07-170 | Macro > Markets & FX > Risk state | The "FX implied vol stressed" flag is permanently off and greyed with no value; wire it from the futures-options pull that feeds the risk reversals. | BROKEN | FREE | NOT FIXED |
| C07-171 | Macro > Markets & FX > Risk state | Its hover reads "no 5y percentile wired, so this flag is OFF rather than guessed" (developer wording). | WORDING | FREE | FIXED |
| C07-172 | Macro > Markets & FX > Risk state | 90 px empty; same content as the World stress "RISK FLAGS 0 OF 5" tile and the state row. | MOVE | FREE | FIXED |
| C07-173 | Macro > Markets & FX > Seven lenses on where the market is | "Dollar smile: BOTTOM (BROAD GLOBAL GROWTH: DOLLAR SOFT)" while every dollar figure on the page has it rising (dollar +1.0% over 20 sessions; EUR/USD -6.3% over 63 sessions); when a lens scores "0 of 1" grey the chip and print "textbook not met". | CONTRADICTION | FREE | FIXED |
| C07-174 | Macro > Markets & FX > Seven lenses on where the market is | The WHY cells of the last two lenses are cut with "…" ("issue 2026-12-2…", "FX (AUD/USD, 2026-12-…"). | WORDING | FREE | FIXED |
| C07-175 | Macro > Markets & FX > Seven lenses on where the market is | The footnote is broken text that starts mid-sentence: "real yields rising (the discount rate going up), credit spreads tightening ... and a normally-sloped curve "Textbook met" counts how many ...". | BROKEN | FREE | FIXED |
| C07-176 | Macro > Markets & FX > Seven lenses on where the market is | Credit lens says "91st percentile of its 36-month range" against 92 on the Credit spreads card. | CONTRADICTION | FREE | FIXED |
| C07-177 | Macro > Markets & FX > Seven lenses on where the market is | Stretched to 1,229 px to match its neighbour with the lower 460 px empty; the WHY column is narrow. | LAYOUT | FREE | FIXED |
| C07-178 | Macro > Markets & FX > Seven lenses on where the market is | Five of the seven readings are already in the summary sentence above; fold or mark as reference. | MOVE | FREE | FIXED |
| C07-179 | Macro > Markets & FX > Quiet or active · the last 30 days | The history holds one day of thirty (17 Dec): every strip has one filled cell and recording stopped twelve days ago; repair the nightly recording and backfill from stored daily bars. | BROKEN | FREE | FIXED |
| C07-180 | Macro > Markets & FX > Quiet or active · the last 30 days | Chips say "2 ACTIVE" today while the one recorded day shows 15 active; the strips do not show today. | CONTRADICTION | FREE | FIXED |
| C07-181 | Macro > Markets & FX > Quiet or active · the last 30 days | Nothing names the two markets that are active now. | MISSING | FREE | FIXED |
| C07-182 | Macro > Markets & FX > Quiet or active · the last 30 days | About 870 empty cells in a 1,229 px card, the tallest in the block; fold until the history records. | LAYOUT | FREE | FIXED |
| C07-183 | Macro > Markets & FX > Quiet or active · the last 30 days | Today's state with its probability per market is held in the data and not shown. | MISSING | FREE | FIXED |
| C07-184 | Macro > Markets & FX > Registered range edges | "1 of 5 stress conditions on" does not say which one. | MISSING | FREE | FIXED |
| C07-185 | Macro > Markets & FX > Registered range edges | "1 of 5 stress conditions on" sits under "0 of 5 flags on" in the Risk state: a different set of five with the same wording. | MISLEADING | FREE | LABELLED |
| C07-186 | Macro > Markets & FX > Registered range edges | No "next session" view: the month-end row is off today but will be on within two sessions. | MISSING | FREE | FIXED |
| C07-187 | Macro > Markets & FX > Registered range edges | The tested core of the page sits 7,300 px down; it should be directly under the state card. | MOVE | FREE | FIXED |
| C07-188 | Macro > Markets & FX > Registered range edges | The measured size of each effect is not in the row ("FX ranges about x% wider"). | MISSING | FREE | FIXED |
| C07-189 | Macro > Markets & FX > Where the market is: Evidence Book strip | Hovers carry the full register entries (60 to 120 words, with ids such as "gr-hmm-trend-direction" and "forecast-miss-shock-fx") with no plain one-line version first. | WORDING | FREE | FIXED |
| C07-190 | Macro > Markets & FX > The fear complex: summary sentence | "VIX 14.82" is the 24 Dec close while the rest of the page uses the 28 Dec close (15.4); the sentence gives no date, and its own 0.85 curve ratio is from 28 Dec. | STALE | FREE | FIXED |
| C07-191 | Macro > Markets & FX > Vol radar and table | Seven of eight rows are the 24 Dec close on 29 Dec although a 28 Dec VIX close is on the page. | STALE | FREE | FIXED |
| C07-192 | Macro > Markets & FX > Vol radar and table | VIX 20-session change is "-45%" here; the chain row gives the same move as "-12.0". | CONTRADICTION | FREE | LABELLED |
| C07-193 | Macro > Markets & FX > Vol radar and table | The note ends with housekeeping about a feed not on the board: "retired: CME CVOL feed frozen since 21 Aug 2026 ... It is not used on this board."; move to a hover. | WORDING | FREE | FIXED |
| C07-194 | Macro > Markets & FX > Vol radar and table | No FX implied vol (EUR/USD, USD/JPY, GBP/USD one-month) on an FX desk; can come from the IBKR futures-options pull already paid for. | MISSING | FREE | WISH: FX option vol is on the Options tab; a copy here can wait. |
| C07-195 | Macro > Markets & FX > The VIX curve | The dial ("as of 2026-12-28") and its own chart ("one year to 2026-12-24") end on different dates. | STALE | FREE | FIXED |
| C07-196 | Macro > Markets & FX > The VIX curve | "+0.85" carries a plus sign a ratio does not need. | WORDING | FREE | FIXED |
| C07-197 | Macro > Markets & FX > The VIX curve | Two small charts with max/min labels only (no dates); 140 px empty. | LAYOUT | FREE | FIXED |
| C07-198 | Macro > Markets & FX > The VIX curve | Repeats a Registered range edges row and a Risk state chip. | MOVE | FREE | WISH: Tidying a small repeat. |
| C07-199 | Macro > Markets & FX > The VIX curve | No full VIX term structure (VIX9D, VIX, VIX3M, VIX6M) today against a week ago; the validated VIX9D/VIX front ratio is drawn nowhere in the block. | MISSING | FREE | WISH: A new chart of the full VIX curve. |
| C07-200 | Macro > Markets & FX > The year in each reading | Eight small charts with no date axis. | LAYOUT | FREE | FIXED |
| C07-201 | Macro > Markets & FX > The year in each reading | Two empty slots in the second row (reviewer: use them for EUR/USD and USD/JPY one-month implied vol). | LAYOUT | FREE | LATER: does not change the morning read |
| C07-202 | Macro > Markets & FX > The year in each reading | Readings are one session behind, as the radar; could fold under the radar. | MOVE | FREE | FIXED |
| C07-203 | Macro > Markets & FX > The forecaster's volatility, 51 markets | The forecaster has SPX500 at 20.15% a year (84th percentile) while the VIX prices about 15: the desk's estimate is a third above the market's and the card does not remark on it. | CONTRADICTION | FREE | FIXED |
| C07-204 | Macro > Markets & FX > The forecaster's volatility, 51 markets | Today's expected range per market is only in hovers. | MISSING | FREE | FIXED |
| C07-205 | Macro > Markets & FX > The forecaster's volatility, 51 markets | A thin strip then 200 px of empty card; put the seven core markets by name with percentile and expected day in pips/points there. | LAYOUT | FREE | FIXED |
| C07-206 | Macro > Markets & FX > The forecaster's volatility, 51 markets | Duplicate of the state row "Volatility"; merge. | MOVE | FREE | FIXED |
| C07-207 | Macro > Markets & FX > The forecaster's volatility, 51 markets | No forecaster vol against implied vol where both exist. | MISSING | FREE | WISH: A new join of two vol tables. |
| C07-208 | Macro > Markets & FX > Options skew · 25-delta risk reversal, 1 month | No unit on the card (the bars are vol points). | MISSING | FREE | FIXED |
| C07-209 | Macro > Markets & FX > Options skew · 25-delta risk reversal, 1 month | The plain reading of each bar ("paying for JPY strength", "balanced") exists only in hovers. | MISSING | FREE | FIXED |
| C07-210 | Macro > Markets & FX > Options skew · 25-delta risk reversal, 1 month | No history or percentile for each skew (a level without history cannot be read). | MISSING | FREE | WISH: Needs skew history to build up. |
| C07-211 | Macro > Markets & FX > Options skew · 25-delta risk reversal, 1 month | No 5-session change. | MISSING | FREE | WISH: Needs skew history to build up. |
| C07-212 | Macro > Markets & FX > The fear complex: Evidence Book strip | Two chip labels are cut with "…" ("The front of the S&P…", "Fear that has run ahead…"). | WORDING | FREE | FIXED |
| C07-213 | Macro > Markets & FX > The fear complex: Evidence Book strip | No card for the validated VIX9D/VIX front ratio with its two cut-offs (calm below 0.8858, dear at or above 0.9669; only in a hover). | MISSING | FREE | WISH: A specialist ratio, held in a hover. |
| C07-214 | Macro > Markets & FX > Live layer: heading strip and quotes line | A whole card is used for one line of small text ("quotes as of Tue 09:44 London"); put the quote time in the heading strip. | LAYOUT | FREE | FIXED |
| C07-215 | Macro > Markets & FX > Live layer: heading strip and quotes line | The live layer starts 10,400 px down the page; move it up to second place. | MOVE | FREE | FIXED |
| C07-216 | Macro > Markets & FX > Yields, live (implied) | The two footnotes contradict each other on the source: "moved by the price change of the exchange bond futures (OANDA stopped pricing its bond CFDs on 4 Dec)" and then, with every row hover, "implied from the bond CFDs through a duration". | CONTRADICTION | FREE | FIXED |
| C07-217 | Macro > Markets & FX > Yields, live (implied) | "Bear steepener" since the close here sits under "BEAR FLATTENER" over 20 days in the Seven lenses (different windows, both labelled). | MISLEADING | FREE | LABELLED |
| C07-218 | Macro > Markets & FX > Yields, live (implied) | The curve chart has no y axis, and two paragraphs of method follow. | LAYOUT | FREE | FIXED |
| C07-219 | Macro > Markets & FX > Yields, live (implied) | Belongs near the top of the page (and equally on the Rates tab). | MOVE | FREE | FIXED |
| C07-220 | Macro > Markets & FX > Yields, live (implied) | No live 2-year gaps against the US for EUR, GBP and JPY (the FX drivers). | MISSING | FREE | WISH: Needs live foreign 2-year prices. |
| C07-221 | Macro > Markets & FX > Equity indices, since 00:00 London | Four big tiles then 500 px of empty card (stretched to its neighbour). | LAYOUT | FREE | FIXED |
| C07-222 | Macro > Markets & FX > Equity indices, since 00:00 London | At London 09:45 the open indices (DAX, FTSE, Euro Stoxx) and the just-closed Nikkei are missing, though the same feed prices them. | MISSING | FREE | BUILT 31 Dec |
| C07-223 | Macro > Markets & FX > Equity indices, since 00:00 London | No small intraday line per index. | MISSING | FREE | WISH: A small line per index is a drawing extra. |
| C07-224 | Macro > Markets & FX > Equity indices, since 00:00 London | Should sit with the yields card near the top. | MOVE | FREE | FIXED |
| C07-225 | Macro > Markets & FX > Range used so far | The order is by pace, so "Corn 74%" sits above "NZD/CAD 77%"; explained only in the hover. | MISLEADING | FREE | LABELLED |
| C07-226 | Macro > Markets & FX > Range used so far | Only the twelve most-used are listed: EUR/USD, GBP/USD, USD/JPY, gold and NQ do not appear unless they rank; pin the seven core markets above the list. | MISSING | FREE | FIXED |
| C07-227 | Macro > Markets & FX > Range used so far | The nine quiet markets are counted but not named. | MISSING | FREE | FIXED |
| C07-228 | Macro > Markets & FX > Range used so far | The range in pips/points is only in the hover. | MISSING | FREE | FIXED |
| C07-229 | Macro > Markets & FX > Range used so far | Should sit near the top of the page. | MOVE | FREE | FIXED |
| C07-230 | Macro > Markets & FX > Correlation of the majors, last five days | "(median 0.56)" does not say what it is the median of. | WORDING | FREE | FIXED |
| C07-231 | Macro > Markets & FX > Correlation of the majors, last five days | One bar and two sentences, then 500 px of empty card; a 7 x 7 heat map of the 21 pair correlations would fill it. | LAYOUT | FREE | FIXED |
| C07-232 | Macro > Markets & FX > Correlation of the majors, last five days | The factor is not named ("the first factor explains x% and is the dollar"). | MISSING | FREE | WISH: js/liveLayerCore.js:190 names the dollar only when the share is high; proving the name needs new work. |
| C07-233 | Macro > Markets & FX > Correlation of the majors, last five days | Merge with the Correlation regime and connectedness cards. | MOVE | FREE | FIXED |
| C07-234 | Macro > Markets & FX > Fair value (BIS real effective exchange rate) | The chips follow the % gap, not the z, and the rule is not stated: NOK -7.3% (z -0.7) is CHEAP while CHF at z +0.5 is NEAR FAIR; BRL (z -1.1) is VERY CHEAP while NZD (z -1.3) is only CHEAP. | MISLEADING | FREE | LABELLED |
| C07-235 | Macro > Markets & FX > Fair value (BIS real effective exchange rate) | There is no TRY row, though MXN, ZAR, CNY, INR, KRW and BRL are covered. | MISSING | FREE | WISH: Needs the lira series. |
| C07-236 | Macro > Markets & FX > Fair value (BIS real effective exchange rate) | The table uses the left 58% of the card and the right 42% is empty (reviewer: a scatter of the gap against the 2-year real yield gap). | LAYOUT | FREE | FIXED |
| C07-237 | Macro > Markets & FX > Fair value (BIS real effective exchange rate) | The card has no title of its own. | LAYOUT | FREE | FIXED |
| C07-238 | Macro > Markets & FX > Fair value (BIS real effective exchange rate) | It changes monthly; fold by default ("mark as reference"). | MOVE | FREE | FIXED |
| C07-239 | Macro > Markets & FX > Short-term fair value | Three rows (GBPUSD, GBPJPY, EURGBP) are the 22 Dec close, a week old, marked only by the small date (the gilt input stopped on 17 Dec). | STALE | FREE | FIXED |
| C07-240 | Macro > Markets & FX > Short-term fair value | Gaps of -3.9 and -4.0 z on models labelled "drifting" mean the model, not the price, is off; a "fair" EURUSD of 1.11420 against 1.06689 will be read as "the site says buy euros". Grey out rows with an "unstable" model or R² under 0.3. | MISLEADING | FREE | FIXED |
| C07-241 | Macro > Markets & FX > Short-term fair value | Half-life intervals "∞", "1661" and "1158.9" days are printed raw. | WORDING | FREE | FIXED |
| C07-242 | Macro > Markets & FX > Short-term fair value | A ten-column number table with no chart and no card title; no chart per pair of price against fair over 250 days. | LAYOUT | FREE | FIXED |
| C07-243 | Macro > Markets & FX > Short-term fair value | Fold by default with the caveat on the fold bar. | MOVE | FREE | FIXED |
| C07-244 | Macro > Markets & FX > Carry against volatility | The vol column is 20-day realised and reads well below the desk's forecaster (GBPCHF 4.0% here, 6.17% a year in the forecaster hover), so the top ratio (1.00) is flattered by a quiet 20 days. | MISLEADING | FREE | FIXED |
| C07-245 | Macro > Markets & FX > Carry against volatility | A column of green "long" is the nearest thing to a trade list in the section, under a "Description only" note. | MISLEADING | FREE | FIXED |
| C07-246 | Macro > Markets & FX > Carry against volatility | The card is undated; the table is 60% of the card width. | MISSING | FREE | FIXED |
| C07-247 | Macro > Markets & FX > Carry against volatility | Carry is the policy-rate gap only; no carry from forward points or 3-month rates (what is actually earned). | MISSING | FREE | WISH: Needs forward or 3-month rates. |
| C07-248 | Macro > Markets & FX > Carry against volatility | No high-carry emerging pairs (USD/MXN, USD/ZAR, USD/TRY, USD/CNH) the owner asked for; the World stress strip quotes "EM CARRY Z -0.41" with no panel behind it (held data free; live quotes a small paid feed). | MISSING | FREE | WISH: Owner decision 28 Dec: the emerging markets are to be built after 4 January. |
| C07-249 | Macro > Markets & FX > Commodity currencies against their exports | Its numbers disagree with the Terms of trade card directly below: AUD basket 12-month +8.4% here against +21.8%, NOK +49.1% against +81.7%, CAD +13.4% against +13.0%. | CONTRADICTION | FREE | FIXED |
| C07-250 | Macro > Markets & FX > Commodity currencies against their exports | "Does AUD track its commodities?" reads no (+0.07 here), yes (+0.50 / +0.59 on Terms of trade) and yes (+0.55 with copper on the coupling dial) on one page. | CONTRADICTION | FREE | FIXED |
| C07-251 | Macro > Markets & FX > Commodity currencies against their exports | The gap is a green "+7.4pp" here and a purple "-2.60" on Terms of trade. | CONTRADICTION | FREE | FIXED |
| C07-252 | Macro > Markets & FX > Commodity currencies against their exports | "AUD and its commodity basket are within 7.4pp over a year" is an odd sentence. | WORDING | FREE | FIXED |
| C07-253 | Macro > Markets & FX > Commodity currencies against their exports | NZD is absent ("no free dairy price series"). | MISSING | FREE | NOT NEEDED: No free dairy series exists, and the card says so (t/macroModelsView.js:62-66). |
| C07-254 | Macro > Markets & FX > Commodity currencies against their exports | Every row ends "so the gap is not read as cheap or rich": nothing a reader can use. | MISLEADING | FREE | LABELLED |
| C07-255 | Macro > Markets & FX > Commodity currencies against their exports | Three small two-line charts without axes. | LAYOUT | FREE | LATER: does not change the morning read |
| C07-256 | Macro > Markets & FX > Commodity currencies against their exports | Merge into the Terms of trade card: one basket per currency, both shown on one row with the reason they differ. | MOVE | FREE | FIXED |
| C07-257 | Macro > Markets & FX > Growth against fear (copper/gold, Brent less WTI) | "Copper / gold 1.500 ×10⁻³" is copper in $/lb over gold in $/oz, a unit nobody quotes; use a plain index. | WORDING | FREE | FIXED |
| C07-258 | Macro > Markets & FX > Growth against fear (copper/gold, Brent less WTI) | No date on the card. | MISSING | FREE | FIXED |
| C07-259 | Macro > Markets & FX > Growth against fear (copper/gold, Brent less WTI) | No state word or chip, alone among the cards. | MISSING | FREE | FIXED |
| C07-260 | Macro > Markets & FX > Growth against fear (copper/gold, Brent less WTI) | The windows for the z-scores are not stated. | MISSING | FREE | FIXED |
| C07-261 | Macro > Markets & FX > Growth against fear (copper/gold, Brent less WTI) | Two numbers and two unlabelled lines; copper/gold is not drawn against the US 10-year yield, which the card claims it moves with. | LAYOUT | FREE | FIXED |
| C07-262 | Macro > Markets & FX > Terms of trade | All four gaps are between -2.3 and -3.4 z "cheap against its basket": that is the dollar leg, not the baskets, and the card does not say so; measure against each currency's trade-weighted index. | MISLEADING | FREE | FIXED |
| C07-263 | Macro > Markets & FX > Terms of trade | The formula "Index = 100 × exp(Σ w·ln(P/P₀))" is printed on the card inside a 170-word method note. | WORDING | FREE | FIXED |
| C07-264 | Macro > Markets & FX > Terms of trade | NZD coverage is 50% (flagged red); closing it needs Global Dairy Trade prices (paid, small). | MISSING | PAID LATER | PAID LATER |
| C07-265 | Macro > Markets & FX > Terms of trade | AUD's daily correlation reads only gold, copper and wheat (20% of the basket); daily iron ore (paid, small, or delayed-free) would lift it. | MISSING | PAID LATER | PAID LATER |
| C07-266 | Macro > Markets & FX > Geopolitical risk index | "128.7, z -0.7, FLAT" while the news ticker the same minute carries "US strike on Cuba" and "Hormuz tanker attacks"; no line says the index is a newspaper count that lags headlines. | MISLEADING | FREE | FIXED |
| C07-267 | Macro > Markets & FX > Geopolitical risk index | No source, no window for the z, no line saying what the index is. | MISSING | FREE | FIXED |
| C07-268 | Macro > Markets & FX > Geopolitical risk index | A full-width card holding one number with no chart (reviewer: a one-year line with dated spikes, and the threats / acts split). | LAYOUT | FREE | FIXED |
| C07-269 | Macro > Markets & FX > Geopolitical risk index | Merge with Policy uncertainty (same family of news-count indices). | MOVE | FREE | FIXED |
| C07-270 | Macro > Markets & FX > Research: did the range lines hold? | The legend says "after a stress day (8+ days)" while each market has 41 stress days. | WRONG | FREE | FIXED |
| C07-271 | Macro > Markets & FX > Research: did the range lines hold? | The evidence chip "UNTESTED" sits beside a measured shortfall of four standard errors ("promised 75% and kept 67.33%"). | CONTRADICTION | FREE | FIXED |
| C07-272 | Macro > Markets & FX > Research: did the range lines hold? | Not linked to the Registered range edges card, which is the same finding from the other side. | MISSING | FREE | FIXED |
| C07-273 | Macro > Markets & FX > Research: did the range lines hold? | The desk's range lines have run narrow (EURUSD and GBPUSD 60%, USDCHF 55%, USDCAD 61.67% against a promised 75%) and this sits in a closed "Research" fold 15,000 px down; move it beside Registered range edges, open, and mirror the headline on the Vol Forecast page. | MOVE | FREE | FIXED |
| C07-274 | Macro > Markets & FX > Research: did the range lines hold? | The left card is a text wall with percentages to two decimals ("67.33%"); the pooled standard errors are admitted to be too small. | LAYOUT | FREE | FIXED |
| C07-275 | Macro > Markets & FX > Research: did the range lines hold? | No audit for the 90th line, no split by session (Asia, London, New York) and no rolling 60-session coverage line per market. | MISSING | FREE | WISH: An audit extension, not morning reading. |
| C07-276 | Macro > Markets & FX > Who is moving whom (network) | The lines have no arrowheads at this size, so the direction the caption describes cannot be read. | LAYOUT | FREE | FIXED |
| C07-277 | Macro > Markets & FX > Who is moving whom (network) | Dated 24 Dec, two sessions old; no labels on the top edges and no top-five edges as text. | STALE | FREE | FIXED |
| C07-278 | Macro > Markets & FX > Who is moving whom (network) | Fold as reference, with the dial card. | MOVE | FREE | FIXED |
| C07-279 | Macro > Markets & FX > The dial and its history (connectedness) | The dial ticks "53" and "64" are unlabelled. | MISSING | FREE | FIXED |
| C07-280 | Macro > Markets & FX > The dial and its history (connectedness) | "+62.7" has no unit (percent of variance). | MISSING | FREE | FIXED |
| C07-281 | Macro > Markets & FX > The dial and its history (connectedness) | AUDUSD as the largest net sender of shocks (+34) is the kind of output the card's own note warns about ("the window is short"). | CHECK | FREE | LABELLED |
| C07-282 | Macro > Markets & FX > Commodity currencies and their commodity: three dials | The three dial cards have no titles of their own and are undated. | LAYOUT | FREE | FIXED |
| C07-283 | Macro > Markets & FX > Commodity currencies and their commodity: three dials | The line "world stress: watch · geopolitical risk 128.7 (-0.7 z, flat)" under the dials has nothing to do with them and repeats the strip at the top of the tab. | LAYOUT | FREE | LABELLED |
| C07-284 | Macro > Markets & FX > Commodity currencies and their commodity: three dials | NZD "uses copper as a stand-in" for its commodity. | MISLEADING | FREE | FIXED |
| C07-285 | Macro > Markets & FX > Commodity currencies and their commodity: three dials | The third block on one question; merge with Terms of trade (which already has 60- and 250-day correlations). | MOVE | FREE | FIXED |
| C07-286 | Macro > Markets & FX > Commodity currencies and their commodity: three dials | No NOK with Brent dial. | MISSING | FREE | WISH: A fourth dial for a currency outside the eight. |
| C07-287 | Macro > Markets & FX > Policy uncertainty: sliders | Three row labels are overdrawn by their slider tracks: the dates in "US daily · 2026-12-27", "US monthly · 2026-11" and "Trade policy · 2026-10 (old)" are cut through. | LAYOUT | FREE | FIXED |
| C07-288 | Macro > Markets & FX > Policy uncertainty: sliders | The US daily index at the 93rd percentile (558.5) is the one stretched reading and gets no chip. | MISSING | FREE | FIXED |
| C07-289 | Macro > Markets & FX > Policy uncertainty: sliders | Merge with Geopolitical risk and fold as reference. | MOVE | FREE | FIXED |
| C07-290 | Macro > Markets & FX > US economic policy uncertainty (daily line) | No dates on the x axis and no window stated. | LAYOUT | FREE | FIXED |
| C07-291 | Macro > Markets & FX > US economic policy uncertainty (daily line) | A noisy daily line with no smoothed (20-day) average over it. | LAYOUT | FREE | FIXED |
| C07-292 | Macro > Markets & FX > Research: the SKEW index and the 2022 break | SKEW is "153.7 (2026-12-28), 87th percentile of the post-break period" here against "152.37 (12-24), 85th percentile of five years" on the vol radar; feed this card's 28 Dec close to the radar. | CONTRADICTION | FREE | FIXED |
| C07-293 | Macro > Markets & FX > Research: the SKEW index and the 2022 break | The card argues before and after the break are "not like for like" while its two averages differ by only 2.3 points (143 against 140.7). | MISLEADING | FREE | FIXED |
| C07-294 | Macro > Markets & FX > Research: the SKEW index and the 2022 break | Could be a hover note on the SKEW row of the radar. | MOVE | FREE | FIXED |
| C07-295 | Macro > Markets & FX > Research: the trend basket and its record | Seven "FALLING" chips (the dollar up against every G10 currency over a year) are the most useful dollar sentence on the page, hidden in a closed research fold, and they contradict the "DOLLAR SOFT" lens chip; they belong in a dollar row on the state card. | MOVE | FREE | FIXED |
| C07-296 | Macro > Markets & FX > Research: the trend basket and its record | The record (Sharpe 0.15 out of sample) is shown without saying whether it is after costs. | MISSING | FREE | FIXED |
| C07-297 | Macro > Markets & FX > Research: the trend basket and its record | The chips are red, which reads as a sell signal beside a null verdict. | MISLEADING | FREE | FIXED |
| C07-298 | Macro > Markets & FX > Research: the trend basket and its record | No date axis on the equity curve. | LAYOUT | FREE | FIXED |
| C07-299 | Macro > Markets & FX > Option walls in expected moves | Off-scale walls are drawn as dim markers pinned at the chart edge with no label: S&P put wall at -21.8 daily moves, AUD/USD call +8.1, USD/CAD +6.7, USD/CHF -6.6. | LAYOUT | FREE | FIXED |
| C07-300 | Macro > Markets & FX > Option walls in expected moves | Registered range edges says "the S&P 500: dealers estimated long gamma" while here the S&P gamma flip is at 0.0 (price on the flip). | CONTRADICTION | FREE | LABELLED |
| C07-301 | Macro > Markets & FX > Option walls in expected moves | Hover names mix house names and feed codes: "XAU/USD put wall" beside "Gold call wall"; "NAS100_USD put wall"; "US30_USD gamma flip"; "SPX500_USD put wall". | WORDING | FREE | FIXED |
| C07-302 | Macro > Markets & FX > Option walls in expected moves | USD/JPY is not drawn ("no one-day expected move stored"). | MISSING | FREE | WISH: Needs the one-day expected move stored for USD/JPY. |
| C07-303 | Macro > Markets & FX > Option walls in expected moves | No strike prices on the card; wall values exist only in hovers. | MISSING | FREE | FIXED |
| C07-304 | Macro > Markets & FX > Option walls in expected moves | The book the walls come from (whole book or one expiry) is not stated. | MISSING | FREE | FIXED |
| C07-305 | Macro > Markets & FX > Option walls in expected moves | Last card on an 18,900 px page and repeats the Options tab; keep a compact version and link. | MOVE | FREE | FIXED |
| C07-306 | fr07 summary > trader's path | No dollar panel: the dollar appears as a chain leg, as "led by the dollar", as seven "FALLING" chips in a closed fold and as "DOLLAR SOFT"; add a panel with level, 1/5/20-session moves, driver and trend signs. | MISSING | FREE | BUILT already (31 Dec check) |
| C07-307 | fr07 summary > trader's path | A reader finishes 18,900 px with no short "what matters this morning" list (what changed since yesterday, tested conditions on today or next session, three markets nearest their expected range, next event with its time); the tested items are not gathered in one place. | MISSING | FREE | BUILT already (31 Dec check) |
| C07-308 | fr07 summary > faults | Charts across both sections have no date axis (the SKEW fold is the only exception). | LAYOUT | FREE | FIXED |
| C07-309 | fr07 summary > faults | Empty card space from equal-height rows across the slice (Equity indices and Correlation of the majors about 500 px each, Seven lenses 460 px, Liquidity conditions 280 px, forecaster's vol 200 px, Global bank credit, Baa). | LAYOUT | FREE | FIXED |
| C07-310 | fr07 summary > faults | No single source per shared number (VIX, SKEW, HY percentile, S&P 20-day change, TGA, RRP percentile) and no single end date per multi-row table or "old" tag on rows behind. | MISSING | FREE | FIXED |
| C07-311 | fr07 summary > reorganisation | Markets & FX order: state card, live layer, tested conditions, Signal or noise, fear complex, one togetherness block, carry, one commodity block; fold the reference blocks (analogues, Seven lenses, quadrant, Quiet or active, fair values, year-in-each-reading, who-is-moving-whom, policy uncertainty with geopolitical risk, SKEW break, trend basket, walls). | MOVE | FREE | FIXED |
| C07-312 | fr07 summary > reorganisation | Credit & liquidity order: headline word with the "measures disagree" sentence, financial conditions, plumbing read with Dollar plumbing and Fed liquidity as detail folds, credit spreads then Stress index and Baa merged, dollar basis; fold the four reference cards. | MOVE | FREE | FIXED |
| C07-313 | fr07 summary > reorganisation | The World stress strip repeats the risk flags, credit, funding and Fed liquidity tiles; the central-bank row repeats the Rates tab. | MOVE | FREE | NOT A FAULT |
| C07-314 | fr07 summary > coverage | Not done by the reviewer: sparkline points unchecked; several data feeds (financial conditions, live layer, fair value, carry, commodity FX, copper/gold, terms of trade) not compared line by line; phone layout not viewed. | CHECK | - | NOTE: about what the review covered, not a fault |


## fr08 Rates & central banks, Curve & yields

| ID | Where | Issue | Kind | Data | Status |
|---|---|---|---|---|---|
| C08-001 | Macro > Rates & central banks > One row per bank | The RBA 12-month path reads "-46bp" here (and on the futures fold bar and the Taylor table), "-47bp" on the meeting board tile, header and row, and "-46.5bp" in the futures table and Rates overnight: one stored figure rounded three ways. | CONTRADICTION | FREE | FIXED |
| C08-002 | Macro > Rates & central banks > One row per bank | The pricing has no date on the row; the as-of is only in hovers. | MISSING | FREE | FIXED |
| C08-003 | Macro > Rates & central banks > One row per bank | The BoE row comes from a curve dated 17 Dec, 12 days older than the others, with nothing on the row to say so; mark any row older than two business days. | STALE | FREE | FIXED |
| C08-004 | Macro > Rates & central banks > One row per bank | No "changed since yesterday / since the last meeting" column (the 1-day change in the 12-month path: "what moved overnight"). | MISSING | FREE | BUILT already (31 Dec check) |
| C08-005 | Macro > Rates & central banks > One row per bank | The desk's own call is not shown beside each bank, though the fold below has it. | MISSING | FREE | NOT NEEDED: The desk's own read lives on Currencies; a second copy repeats it. |
| C08-006 | Macro > Rates & central banks > One row per bank | Five other boards repeat its figures; it should stay the lead and the others point back to it. | MOVE | FREE | FIXED |
| C08-007 | Macro > Rates & central banks > Meeting by meeting, all eight banks | The Fed rate is written five ways across the group: "4.00–4.25%" (summary, cards, futures table), "4.125%" (meeting board, statements board, Taylor, Rates overnight), "4.13%" (Fed path chart), "4-4.25%" (statement text) and "400bps - 425bps" (Atlanta card). | CONTRADICTION | FREE | FIXED |
| C08-008 | Macro > Rates & central banks > Meeting by meeting, all eight banks | The age of the BoE curve reads three ways: chip "OFFICIAL · 12 DAYS OLD" here, "6 trading days old" on the BoE fold bar and "CURVE DATED 11 DAYS AGO · VERY STALE" inside that fold. | CONTRADICTION | FREE | FIXED |
| C08-009 | Macro > Rates & central banks > Meeting by meeting, all eight banks | The BoE "1W CHG" column is a week change on a curve that stopped on 17 Dec, so it is not this week's change, and the column does not say so. | MISLEADING | FREE | FIXED |
| C08-010 | Macro > Rates & central banks > Meeting by meeting, all eight banks | Mixed precision in one column ("+22bp", "+9.1bp", "+0.9bp"). | WORDING | FREE | FIXED |
| C08-011 | Macro > Rates & central banks > Meeting by meeting, all eight banks | RBNZ shows "no pricing" ("no New Zealand rate futures and no free OIS feed is held"); closing it needs ASX 90-day bank bill futures (paid, small, IBKR). | MISSING | PAID LATER | PAID LATER |
| C08-012 | Macro > Rates & central banks > Meeting by meeting, all eight banks | 3,081 px tall when open: seven near-identical tables in one column; needs a bank picker or two-column layout. | LAYOUT | FREE | FIXED |
| C08-013 | Macro > Rates & central banks > Meeting by meeting, all eight banks | No chart of the paths: one small chart with all eight implied paths on a common "bp from today" axis at the top. | MISSING | FREE | WISH: A new chart of eight paths. |
| C08-014 | Macro > Rates & central banks > Meeting by meeting, all eight banks | No "surprise" history: the last decision against what was priced the day before it. | MISSING | FREE | WISH: Needs stored day-before pricing. |
| C08-015 | Macro > Rates & central banks > Meeting by meeting, all eight banks | The same rows are repeated in "What the futures price", the ECB/BoE/BoJ mini boards, the rates board's Fed rows, the Fed path chart and the BoE fold; merge into this board. | MOVE | FREE | FIXED |
| C08-016 | Macro > Rates & central banks > Taylor rule | The ECB row uses euro-area unemployment (6.6%) against a natural rate of 3.5 defined for Germany; the -3.10 output-gap term it creates is the only reason the fold bar says "BELOW: ECB" (with a euro-area natural rate near 6.5 the row would read about +2 points above policy). | WRONG | FREE | NOT A FAULT |
| C08-017 | Macro > Rates & central banks > Taylor rule | The footnote says "Japan core" and the row note "core CPI ex fresh food", but the hover on the BoJ figure says "CPI all items, Japan". | CONTRADICTION | FREE | FIXED |
| C08-018 | Macro > Rates & central banks > Taylor rule | RBNZ inputs are dated July and its market column reads "pending". | STALE | FREE | LABELLED |
| C08-019 | Macro > Rates & central banks > Taylor rule | The last column ("1.00 + 3.7 +0.87 +0.20") is hard to parse and the footnote is a wall of text. | LAYOUT | FREE | LATER: does not change the morning read |
| C08-020 | Macro > Rates & central banks > Taylor rule | Three numeric columns where a small bar per bank (rule against policy against market) would read faster. | MISSING | FREE | WISH: A drawing of printed figures. |
| C08-021 | Macro > Rates & central banks > Taylor rule | No core-inflation option, though the Economy section now holds core series. | MISSING | FREE | WISH: A second version of a specialist rule. |
| C08-022 | Macro > Rates & central banks > Central banks: the eight cards | The Fed card dates the TIPS 10-year 2.87% "2026-12-28"; the Real-yield layer dates the same 2.87% "2026-12-24" (the data says 24 Dec). | CONTRADICTION | FREE | FIXED |
| C08-023 | Macro > Rates & central banks > Central banks: the eight cards | "real yield: no series for this currency" on five cards (BoE, BoJ, RBA, RBNZ, BoC), although the 10-year and CPI for the UK, Japan, Canada and Australia are held on other boards. | MISSING | FREE | BUILT already (31 Dec check) |
| C08-024 | Macro > Rates & central banks > Central banks: the eight cards | "short leg" is a code name and means different things on different cards (a 2-year yield for USD, Bank Rate for GBP). | WORDING | FREE | FIXED |
| C08-025 | Macro > Rates & central banks > Central banks: the eight cards | Three cards leave half their height empty and the RBNZ card is nearly blank. | LAYOUT | FREE | LATER: does not change the morning read |
| C08-026 | Macro > Rates & central banks > Central banks: the eight cards | Everything on the cards is also in the summary row and the statements board; merge into the statements board or mark as reference. | MOVE | FREE | FIXED |
| C08-027 | Macro > Rates & central banks > Central banks: the eight cards | No balance-sheet direction (QT pace) per bank on any board in the group. | MISSING | FREE | WISH: Needs balance-sheet data for each bank. |
| C08-028 | Macro > Rates & central banks > Statements board: the nine cards | Machine-written "wording change" chips carry noise: Fed "EDT → EST" (a clock change); BoC "subject → expects growth", "end → time", "revised → picked"; BoE "raised → reducing", "conflict, the degree → still restrictive stance". Filter to policy sentences. | WORDING | FREE | FIXED |
| C08-029 | Macro > Rates & central banks > Statements board: the nine cards | The ECB wording change shows "tightened → eased slightly" while the ECB summary above it says financing conditions "are now tightening". | CONTRADICTION | FREE | LABELLED |
| C08-030 | Macro > Rates & central banks > Statements board: the nine cards | The Fed vote note says the vote "removes the prior hawkish push for a bigger hike", but the 28 Oct meeting it compares with was a hold with dissents for a hike. | WRONG | FREE | FIXED |
| C08-031 | Macro > Rates & central banks > Statements board: the nine cards | BoC and ECB (29 Oct) carry "(The summary written for this statement contradicted the record and is not shown.)", which reads as a system message. | WORDING | FREE | FIXED |
| C08-032 | Macro > Rates & central banks > Statements board: the nine cards | Many sentences are cut mid-word ("un…", "sinc…", "Dom…", "initi…"); show whole sentences or a "more" control. | WORDING | FREE | FIXED |
| C08-033 | Macro > Rates & central banks > Statements board: the nine cards | The SNB tone chart axis reads "20 Mar · 11 Dec · 10 Dec" with no years (it spans 2025 and 2026), so it looks like two December meetings one day apart. | MISLEADING | FREE | NOT A FAULT |
| C08-034 | Macro > Rates & central banks > Statements board: the nine cards | The fold bar chip says "RBNZ STATEMENTS BLOCKED SINCE JULY": no RBNZ read, only a headline. | BROKEN | FREE | NOT FIXED |
| C08-035 | Macro > Rates & central banks > Statements board: the nine cards | The BoC raised rates and is labelled NEUTRAL, and the SNB text says "a hawkish tilt that is bullish for CHF" under a NEUTRAL chip (the +0.50 threshold is the reason; word and sentence disagree for a reader). | MISLEADING | FREE | FIXED |
| C08-036 | Macro > Rates & central banks > Statements board: the nine cards | Stored tone reads are thin: ECB 4 of 8, RBA 4 of 8, BoC 4 of 8, SNB 2 of 8. | MISSING | FREE | WISH: Needs older statements read and stored. |
| C08-037 | Macro > Rates & central banks > Statements board: the nine cards | 3,282 px with every sub-fold open; cards are uneven; the RBNZ card is a tall empty box. | LAYOUT | FREE | LATER: does not change the morning read |
| C08-038 | Macro > Rates & central banks > Statements board: the nine cards | No vote-split history strip per bank (the votes are stored). | MISSING | FREE | WISH: A history strip; the latest vote is shown. |
| C08-039 | Macro > Rates & central banks > Statements board: hawkish to dovish table | The table lists 7 banks while the footer says "8 of 9 have a read" (the ninth is the Beige Book, not a bank and not in the table). | WRONG | FREE | FIXED |
| C08-040 | Macro > Rates & central banks > Statements board: hawkish to dovish table | Buried at the bottom of a 3,000 px fold; move up beside the summary row or make it a sort option there. | MOVE | FREE | BUILT already (31 Dec check) |
| C08-041 | Macro > Rates & central banks > Statements board: hawkish to dovish table | No scatter of tone against 6-month priced bp to show the outliers (RBA hawkish with cuts priced; BoE least hawkish with +45bp priced). | MISSING | FREE | WISH: A new chart. |
| C08-042 | Macro > Rates & central banks > What the futures price (3, 6 and 12 months) | The BoE row sits under a "FUTURES PULLED 2H AGO" chip although its source is the 17 Dec curve; not marked stale on this board. | STALE | FREE | FIXED |
| C08-043 | Macro > Rates & central banks > What the futures price (3, 6 and 12 months) | Adds nothing the summary row and meeting board do not show; keep its bars as the top strip of the meeting board and retire the separate fold (owner's yes needed). | MOVE | FREE | FIXED |
| C08-044 | Macro > Rates & central banks > What the futures price (3, 6 and 12 months) | Only a 1-week change column; no 1-day or since-last-meeting column. | MISSING | FREE | BUILT already (31 Dec check) |
| C08-045 | Macro > Rates & central banks > What the futures price: ECB, BoE and BoJ mini boards | The ECB December row shows "12%" with no sign where the meeting board shows "-12%" (a cut chance). | CONTRADICTION | FREE | FIXED |
| C08-046 | Macro > Rates & central banks > What the futures price: ECB, BoE and BoJ mini boards | The BoE contract chips say "0 1W" while their hovers say 4 weeks -19bp to -30bp. | MISLEADING | FREE | LABELLED |
| C08-047 | Macro > Rates & central banks > What the futures price: ECB, BoE and BoJ mini boards | A footnote calls this "A proxy for an OIS curve" while the BoE block says its rows are the BoE's own OIS curve. | CONTRADICTION | FREE | FIXED |
| C08-048 | Macro > Rates & central banks > What the futures price: ECB, BoE and BoJ mini boards | A third copy of the same rows; mark as reference and move the contract-average chips into the meeting board's per-bank table. | MOVE | FREE | FIXED |
| C08-049 | Macro > Rates & central banks > Policy-rate differential (every pair) | No date on the panel and no hover text at all. | MISSING | FREE | FIXED |
| C08-050 | Macro > Rates & central banks > Policy-rate differential (every pair) | The matrix mirrors itself (the lower triangle is the upper one with the sign flipped). | LAYOUT | FREE | LATER: does not change the morning read |
| C08-051 | Macro > Rates & central banks > Policy-rate differential (every pair) | No toggle to "12 months ahead as priced" (forward carry) and no link to the carry board. | MISSING | FREE | WISH: A forward version of the grid can wait. |
| C08-052 | Macro > Rates & central banks > The priced policy path, pair by pair | The fold bar says "AUDUSD -109bp" and the chart inside says "AUD/USD 12m -110bp". | CONTRADICTION | FREE | FIXED |
| C08-053 | Macro > Rates & central banks > The priced policy path, pair by pair | The chip "LAPTOP FEED: CHECK ITS DATE" is an instruction to the reader, not a state. | WORDING | FREE | FIXED |
| C08-054 | Macro > Rates & central banks > The priced policy path, pair by pair | EUR/JPY 3 months is shown as "-0bp". | WORDING | FREE | FIXED |
| C08-055 | Macro > Rates & central banks > The priced policy path, pair by pair | The GBP legs use the 17 Dec curve and are not marked. | STALE | FREE | FIXED |
| C08-056 | Macro > Rates & central banks > The priced policy path, pair by pair | The chart uses the left 60% of the card and leaves the right third empty; no bp axis; chips are cut ("SHORT-RATE FUTURES AS A LEAD…"). | LAYOUT | FREE | FIXED |
| C08-057 | Macro > Rates & central banks > The priced policy path, pair by pair | The pair-level view deserves to sit higher, right after the meeting board. | MOVE | FREE | FIXED |
| C08-058 | Macro > Rates & central banks > The priced policy path, pair by pair | No 20-day price change of the pair beside each bar ("path moved for the base, price went the other way"). | MISSING | FREE | WISH: One more figure on a folded panel; Pair shows gap against price. |
| C08-059 | Macro > Rates & central banks > The priced policy path, pair by pair | No 1-week change in each gap; no NZD or AUD crosses. | MISSING | FREE | WISH: Needs stored gaps and more crosses. |
| C08-060 | Macro > Rates & central banks > Rates and policy board: US Treasury curve | A Curve & yields panel sitting in the central-bank section, while the Curve section has no plain "US curve today" card; move or mirror it. | MOVE | FREE | FIXED |
| C08-061 | Macro > Rates & central banks > Rates and policy board: US Treasury curve | No live tile for today's move (the leg chart shows an intraday 2-year of 4.88 and 10-year of 5.10 against these closes). | MISSING | FREE | WISH: The live yields are elsewhere on Rates. |
| C08-062 | Macro > Rates & central banks > Rates and policy board: slopes | The 2s10s percentile reads 6 (1 year) and 53 (5 years) here and "the 34th percentile of three years" on the Curve section's card: three answers for "the percentile". | CONTRADICTION | FREE | LABELLED |
| C08-063 | Macro > Rates & central banks > Rates and policy board: slopes | The card is two-thirds empty below the table. | LAYOUT | FREE | FIXED |
| C08-064 | Macro > Rates & central banks > Rates and policy board: slopes | Duplicate of "Where each slope sits in its own history" in Curve & yields (which has six slopes); merge into that one. | MOVE | FREE | FIXED |
| C08-065 | Macro > Rates & central banks > Rates and policy board: policy path beside the curve | Fed meeting odds are "79.6%" and "36.4%" here and "80%" and "36%" on the other boards. | CONTRADICTION | FREE | FIXED |
| C08-066 | Macro > Rates & central banks > Rates and policy board: policy path beside the curve | The legend sentence "Odds above 100% mean more than one step is priced" applies to nothing shown. | WORDING | FREE | FIXED |
| C08-067 | Macro > Rates & central banks > Rates and policy board: policy path beside the curve | Chips are truncated. | WORDING | FREE | FIXED |
| C08-068 | Macro > Rates & central banks > Rates and policy board: policy path beside the curve | A fourth copy of the Fed rows; merge into the Fed path fold directly below. | MOVE | FREE | FIXED |
| C08-069 | Macro > Rates & central banks > Rates and policy board: two measures of "policy priced in" | Half the card is empty, and the same pair is repeated in a sentence on the Fed path fold; merge there. | MOVE | FREE | FIXED |
| C08-070 | Macro > Rates & central banks > Rates and policy board: two measures of "policy priced in" | No short history of the difference to show whether "+0.4 steps" is unusual. | MISSING | FREE | WISH: Needs history of a specialist difference. |
| C08-071 | Macro > Rates & central banks > Rates and policy board: 10-year gap to Treasuries | UK reads "+5bp" while Global yields shows UK 10Y 5.04% and US 10Y 5.04%: the gap is measured on 17 Dec against that day's US yield, which looks wrong beside two equal levels. | MISLEADING | FREE | FIXED |
| C08-072 | Macro > Rates & central banks > Rates and policy board: 10-year gap to Treasuries | The subtitle says "from the global yields board above"; that board is in the other section, not above. | WRONG | FREE | FIXED |
| C08-073 | Macro > Rates & central banks > Rates and policy board: 10-year gap to Treasuries | Germany is dated 2026-12-28 here and 2026-12-24 on the Global yields row. | CONTRADICTION | FREE | FIXED |
| C08-074 | Macro > Rates & central banks > Rates and policy board: 10-year gap to Treasuries | The hovers describe the 2-year source ("the 2y is the core 2y store's…") on a 10-year table. | WRONG | FREE | FIXED |
| C08-075 | Macro > Rates & central banks > Rates and policy board: 10-year gap to Treasuries | The UK row is stale (17 Dec); the others are 1 to 4 days old. | STALE | FREE | FIXED |
| C08-076 | Macro > Rates & central banks > Rates and policy board: 10-year gap to Treasuries | Belongs in Curve & yields as a fifth column view of Global yields (which has only the 2-year gap); move and drop this copy. | MOVE | FREE | FIXED |
| C08-077 | Macro > Rates & central banks > The Fed path against the yields: priced path chart | This is the chart the meeting board lacks; it should sit at the top of that board. | MOVE | FREE | WISH: A move of one chart. |
| C08-078 | Macro > Rates & central banks > The Fed path against the yields: priced path chart | No same chart for the other seven banks from the same store. | MISSING | FREE | WISH: Seven more charts. |
| C08-079 | Macro > Rates & central banks > The Fed path against the yields: curve with 1D / 5D / 20D pills | One fold shows 2Y "5D" = +4bp and "20D" = +16bp on the pills (sessions) and 2Y "5D" = -1bp and "20D" = +11bp on the ribbon and table directly below (7 and 28 calendar days), under the same labels; rename the calendar windows "1 week" and "4 weeks". | CONTRADICTION | FREE | FIXED |
| C08-080 | Macro > Rates & central banks > The Fed path against the yields: curve with 1D / 5D / 20D pills | Third drawing of the US curve in the group (rates board, here, curve ridge); merge with the rates board's curve card. | MOVE | FREE | WISH: Merging curve drawings is tidying. |
| C08-081 | Macro > Rates & central banks > The Fed path against the yields: where the 2Y's move came from | On a week with a -1bp move ("2Y -1bp = futures path +3bp + offset -4bp") the picture is a decomposition of noise. | MISLEADING | FREE | FIXED |
| C08-082 | Macro > Rates & central banks > The Fed path against the yields: where the 2Y's move came from | A wide card with one thin ribbon and a lot of empty space; fold it inside the table below as its picture. | LAYOUT | FREE | LATER: does not change the morning read |
| C08-083 | Macro > Rates & central banks > The Fed path against the yields: where the 2Y's move came from | Only one window is drawn though the caption says "one scale for all rows"; show all three as three ribbons. | MISSING | FREE | LABELLED |
| C08-084 | Macro > Rates & central banks > The Fed path against the yields: priced path and yields, same dates | The footnote says "A priced hike is red, a priced cut green" while the table colours +1bp and +7bp green and -1bp red, and the fold above says "Hikes green, cuts red, as on every rates board". | CONTRADICTION | FREE | FIXED |
| C08-085 | Macro > Rates & central banks > The Fed path against the yields: priced path and yields, same dates | The chip says "STRIP PULLED JUST NOW" while the same 07:30 pull is "2H OLD" on the meeting board and "2H AGO" on the futures board. | CONTRADICTION | FREE | FIXED |
| C08-086 | Macro > Rates & central banks > The Fed path against the yields: priced path and yields, same dates | The 20D column runs "from 11-30" and its 10Y reads +11bp against +10bp for "20d" on the card two folds up. | CONTRADICTION | FREE | LABELLED |
| C08-087 | Macro > Rates & central banks > The Fed path against the yields: priced path and yields, same dates | The footnote is about 230 words; cut to two lines with the rest in a hover. | LAYOUT | FREE | FIXED |
| C08-088 | Macro > Rates & central banks > The Fed path against the yields: priced path and yields, same dates | The table headers wrap into three lines ("1D FROM 12-24 (STRIP 12-27)"); the densest text in the group. | LAYOUT | FREE | FIXED |
| C08-089 | Macro > Rates & central banks > The Fed path against the yields: Atlanta Fed window odds | Dated 2026-12-24, five days old (chip "5D OLD"). | STALE | FREE | FIXED |
| C08-090 | Macro > Rates & central banks > The Fed path against the yields: Atlanta Fed window odds | Only above/below odds; no full distribution by 25bp bucket (which the Atlanta Fed publishes). | MISSING | FREE | WISH: A full odds table is specialist detail. |
| C08-091 | Macro > Rates & central banks > The Fed path against the yields: Atlanta Fed window odds | Could sit beside the Fed table in the meeting board. | MOVE | FREE | WISH: A move of one table. |
| C08-092 | Macro > Rates & central banks > The Bank of England priced path: chart and "in words" | The BoE curve stopped on 17 Dec; the Bank publishes the next business day, so eleven days without a file suggests the capture stopped. Sterling pricing went dark for 12 days; use SONIA futures from the laptop pull as a same-day fallback. | BROKEN | FREE | LABELLED |
| C08-093 | Macro > Rates & central banks > The Bank of England priced path: chart and "in words" | "Twelve months out the curve is at 4.61%" in words against 4.62% after the 16 Dec meeting in the table beside it. | CONTRADICTION | FREE | FIXED |
| C08-094 | Macro > Rates & central banks > The Bank of England priced path: chart and "in words" | "now" in the chart legend is 17 Dec. | MISLEADING | FREE | FIXED |
| C08-095 | Macro > Rates & central banks > The Bank of England priced path: chart and "in words" | Third copy of the BoE rows; keep the chart and merge into the meeting board's BoE block. | MOVE | FREE | FIXED |
| C08-096 | Macro > Rates & central banks > The Bank of England priced path: meeting by meeting | The "1 day" column (+4 to +24bp) is the move on the MPC day itself (16 to 17 Dec), which the reader is not told. | MISLEADING | FREE | FIXED |
| C08-097 | Macro > Rates & central banks > The Bank of England priced path: meeting by meeting | Duplicate of the meeting board's BoE block; merge. | MOVE | FREE | FIXED |
| C08-098 | Macro > Rates & central banks > The world's rate cycle | A fold that opens to one sentence and a button, all already on the fold bar; fold it into the summary row's caption as one line. | MOVE | FREE | FIXED |
| C08-099 | Macro > Rates & central banks > The world's rate cycle | No 24-month strip of the hiking / cutting / on-hold counts. | MISSING | FREE | WISH: Needs 24 months of counts. |
| C08-100 | Macro > Rates & central banks > FOMC day, the two windows | "times shown in London; the strip is ET": the labels above the strip are London and the axis below is ET, two time zones on one small strip. | MISLEADING | FREE | FIXED |
| C08-101 | Macro > Rates & central banks > FOMC day, the two windows | "Wed, 16 Sept 2026 SEP" puts the month and the projections tag side by side. | WORDING | FREE | FIXED |
| C08-102 | Macro > Rates & central banks > FOMC day, the two windows | The intended analysis (range share per window) is not there: "no number is shown until the result is banked". | MISSING | FREE | WISH: Waits for the study to be banked. |
| C08-103 | Macro > Rates & central banks > FOMC day, the two windows | The left card is half empty. | LAYOUT | FREE | LABELLED |
| C08-104 | Macro > Rates & central banks > FOMC day, the two windows | Belongs with the Calendar (fine here folded as reference). | MOVE | FREE | LABELLED |
| C08-105 | Macro > Rates & central banks > FOMC day, the two windows | No same two-window strip for ECB days (13:15 and 13:45 London) and BoE days. | MISSING | FREE | WISH: Needs the same study for two more banks. |
| C08-106 | Macro > Rates & central banks > Central-bank speakers this week | The fold bar says "none scheduled in the next 7 days"; inside there is a row dated Monday (yesterday). | CONTRADICTION | FREE | FIXED |
| C08-107 | Macro > Rates & central banks > Central-bank speakers this week | The one row is not a central banker: "Mon 14:30 · US government · President Trump Speaks · MEDIUM". | WRONG | FREE | FIXED |
| C08-108 | Macro > Rates & central banks > Central-bank speakers this week | Past rows are not marked done, the card does not say "holiday week, no speakers", and the next scheduled central-bank speech beyond 7 days is not shown. | MISSING | FREE | FIXED |
| C08-109 | Macro > Rates & central banks > Central-bank speakers this week | Merge with Speech drift into one "speakers" fold (scheduled above, delivered below). | MOVE | FREE | FIXED |
| C08-110 | Macro > Rates & central banks > Speech drift | The fold bar says "more hawkish than the last statement: BoE · more dovish: Fed, ECB, BoJ" without the "ONE SPEECH ONLY" caveat the body carries. | MISLEADING | FREE | FIXED |
| C08-111 | Macro > Rates & central banks > Speech drift | "7 speeches read in 14 days" against 4 in the table (the other 3 not explained). | CONTRADICTION | FREE | FIXED |
| C08-112 | Macro > Rates & central banks > Speech drift | The latest-speech text is cut mid-word ("le", "hawkis", "produc"). | WORDING | FREE | FIXED |
| C08-113 | Macro > Rates & central banks > Speech drift | RBNZ is absent with no line saying why. | MISSING | FREE | FIXED |
| C08-114 | Macro > Curve & yields > Rates overnight | "the three largest:" is followed by one item. | WRONG | FREE | FIXED |
| C08-115 | Macro > Curve & yields > Rates overnight | "7 of the 8 rows on this card stale": CHF's 2-year is a month old (30 Nov), GBP's is 12 days old (17 Dec), others are 24 Dec prints; NZD has nothing held. | STALE | FREE | LABELLED |
| C08-116 | Macro > Curve & yields > Rates overnight | The stale chip does not separate "holiday, last print" (24 Dec) from "capture stopped" (17 Dec, 30 Nov). | MISSING | FREE | FIXED |
| C08-117 | Macro > Curve & yields > Rates overnight | It says "Nothing unusual" then lists three priced-path moves of about +4.5bp flagged "no z yet (6 stored daily changes, 20 needed)", so it cannot say whether its biggest movers are unusual. | MISLEADING | FREE | FIXED |
| C08-118 | Macro > Curve & yields > Rates overnight | Units sit oddly ("5d +4.0 z +0.1 · 20d +16.0 z +0.5 bp"). | WORDING | FREE | FIXED |
| C08-119 | Macro > Curve & yields > Rates overnight | Dense two-line cells in grey; the eye has no anchor and the only bright row is USD. | LAYOUT | FREE | LATER: does not change the morning read |
| C08-120 | Macro > Curve & yields > Rates overnight | No one-line plain read at the top naming the currency whose gap moved most and whether its pair followed. | MISSING | FREE | BUILT already (31 Dec check) |
| C08-121 | Macro > Curve & yields > Rates overnight | No daily Swiss 2-year (SNB data portal) or New Zealand 2-year (RBNZ wholesale rates), both free. | MISSING | FREE | NOT NEEDED: Owner decision 6 Dec: no New Zealand 2-year pull; the Swiss part would be new data. |
| C08-122 | Macro > Curve & yields > Rates vs price (the leg chart) | With more than one line on, each line is drawn on its own hidden scale but the one visible left axis (4.40 to 5.00) looks as if it applies to all: the 10-year (5.10) plots below the 2-year (4.88) and the spread in bp (143.5) sits at "4.85". | MISLEADING | FREE | FIXED |
| C08-123 | Macro > Curve & yields > Rates vs price (the leg chart) | Readouts are undated intraday values: US 2y 4.88 and 10y 5.10 against 4.85% and 5.04% (28 Dec close) on every other board, and "US 10y real yield (daily) 2.86" against 2.87% elsewhere. | CONTRADICTION | FREE | FIXED |
| C08-124 | Macro > Curve & yields > Rates vs price (the leg chart) | The rolled SOFR minus Euribor line steps up about 30bp on 15 Dec (the contract roll), so levels before and after are not comparable and correlations across that bar include the step. | WRONG | FREE | FIXED |
| C08-125 | Macro > Curve & yields > Rates vs price (the leg chart) | The 2-year line has flat, stepped stretches in October and November (gaps in its intraday history). | BROKEN | FREE | LABELLED |
| C08-126 | Macro > Curve & yields > Rates vs price (the leg chart) | The correlation pane stops about two sessions before the last candle. | BROKEN | FREE | FIXED |
| C08-127 | Macro > Curve & yields > Rates vs price (the leg chart) | The default "my line" is the same series as the first chip (both read 143.5). | MISLEADING | FREE | FIXED |
| C08-128 | Macro > Curve & yields > Rates vs price (the leg chart) | The chip row carries a 130-character code-name chip ("MY LINE: EURIBOR I2! ROLLING (2ND QUARTERLY, STITCHED LIKE TRADINGVIEW) MINUS SOFR SR32! ROLLING…, FLIPPED"). | WORDING | FREE | FIXED |
| C08-129 | Macro > Curve & yields > Rates vs price (the leg chart) | The price axis shows 1.07 for EURUSD (two decimals), and with four lines the chart is unreadable. | LAYOUT | FREE | FIXED |
| C08-130 | Macro > Curve & yields > Rates vs price (the leg chart) | The pair's own 2-year gap is not offered as a line (chips are all US or Bund lines), so USDJPY or AUDUSD cannot be set against their own gap though the gaps are held daily. | MISSING | FREE | BUILT already (31 Dec check) |
| C08-131 | Macro > Curve & yields > Rates vs price (the leg chart) | No standing table "each major against its 2-year gap: 20-day correlation, gap move, price move, together or apart", the morning answer the reader now builds by hand. | MISSING | FREE | BUILT already (31 Dec check) |
| C08-132 | Macro > Curve & yields > Rates vs price: build your own line | Code names throughout ("I2!", "SR32!", "ER32", "= what I2! showed in the video week"). | WORDING | FREE | FIXED |
| C08-133 | Macro > Curve & yields > Rates vs price: build your own line | Many series start 2026-11, so most lines have six weeks of history. | MISSING | FREE | LABELLED |
| C08-134 | Macro > Curve & yields > Rates vs price: build your own line | Native white select boxes break the dark style; the list of about 118 options has no grouping and no plain-word presets ("ECB path minus Fed path"). | LAYOUT | FREE | FIXED |
| C08-135 | Macro > Curve & yields > Rates vs price: build your own line | Not marked as a research tool. | MOVE | FREE | FIXED |
| C08-136 | Macro > Curve & yields > The curve through time: headline and ridge chart | The Replay hover says "over the last 90 days"; the window has "61 frames" (trading days). | CONTRADICTION | FREE | FIXED |
| C08-137 | Macro > Curve & yields > The curve through time: headline and ridge chart | The replay opens on day 1, not the latest day, and its "3.88" point label overlaps the "4.0" axis tick. | LAYOUT | FREE | FIXED |
| C08-138 | Macro > Curve & yields > The curve through time: headline and ridge chart | The ridge chart's left axis (3.20 / 4.51 / 5.82) cannot be read against the lifted ridges, and about 200 px of card is empty beneath it. | LAYOUT | FREE | LABELLED |
| C08-139 | Macro > Curve & yields > The curve through time: headline and ridge chart | The headline sentence ("bear flattener...") should be the first line of the section, above Rates overnight. | MOVE | FREE | FIXED |
| C08-140 | Macro > Curve & yields > The curve through time: headline and ridge chart | No plain "curve today against 1 week, 1 month, 1 year ago" chart in this section. | MISSING | FREE | WISH: A new chart; the curve is already drawn elsewhere on Rates. |
| C08-141 | Macro > Curve & yields > The curve through time: where each slope sits in its own history | Fed funds–2y "20D -2" sits beside a 2-year 20D of +16bp and a 25bp hike on 9 Dec (which would make about -9); the card does not say which fed funds date it used. | CHECK | FREE | NOT A FAULT |
| C08-142 | Macro > Curve & yields > The curve through time: where each slope sits in its own history | No same six-slope strip for Germany, the UK and Japan. | MISSING | FREE | WISH: Needs slope history for three more countries. |
| C08-143 | Macro > Curve & yields > The curve through time: the curve's memory | Half the card below the colour strip is empty. | LAYOUT | FREE | FIXED |
| C08-144 | Macro > Curve & yields > The curve through time: the curve's memory | No dates under the strip (first and last week). | MISSING | FREE | FIXED |
| C08-145 | Macro > Curve & yields > The curve through time: do yields and prices move together right now? | The note says the 60-bar window "is a description of the last hour"; 60 five-minute bars are five hours. | WRONG | FREE | FIXED |
| C08-146 | Macro > Curve & yields > The curve through time: do yields and prices move together right now? | A 5-day correlation of -0.51 sits under the word "DECOUPLED" with no rule stated (the state reads off the 60-bar figure). | MISLEADING | FREE | FIXED |
| C08-147 | Macro > Curve & yields > The curve through time: do yields and prices move together right now? | It answers for EUR/USD only; no rows for GBPUSD, USDJPY, AUDUSD, USDCAD and gold (against real yields). | MISSING | FREE | WISH: The per-currency link is in the Global yields table; more rows here can wait. |
| C08-148 | Macro > Curve & yields > The curve through time: SOFR − Euribor spread turn log | "reverted / followed 8 / 7" accounts for 15 of 35 turns; the other 20 are not explained. | MISSING | FREE | FIXED |
| C08-149 | Macro > Curve & yields > The curve through time: SOFR − Euribor spread turn log | The 143.5bp level includes the 15 Dec roll step. | WRONG | FREE | LABELLED |
| C08-150 | Macro > Curve & yields > The curve through time: SOFR − Euribor spread turn log | Tile labels wrap awkwardly ("4H LATER: REVERTED / FOLLOWED") and two evidence chips are cut off. | LAYOUT | FREE | FIXED |
| C08-151 | Macro > Curve & yields > The curve through time: SOFR − Euribor spread turn log | The owner's own study, not a market read; mark as reference / research. | MOVE | FREE | FIXED |
| C08-152 | Macro > Curve & yields > Global yields | The UK gap reads -33bp while the two levels shown give 4.48 - 4.85 = -37 (the gap is date-matched to 17 Dec, with nothing showing the US yield it was compared with). | MISLEADING | FREE | FIXED |
| C08-153 | Macro > Curve & yields > Global yields | A rising yield is tinted red and a falling one green here, while a priced hike is green on the central-bank boards: two colour rules for "rates up". | CONTRADICTION | FREE | FIXED |
| C08-154 | Macro > Curve & yields > Global yields | No Switzerland, New Zealand, France or Italy rows. | MISSING | FREE | WISH: Needs new country series. |
| C08-155 | Macro > Curve & yields > Global yields | A hover carries a developer note ("until 2026-12-03 this board showed the 5-year par yield"). | WORDING | FREE | FIXED |
| C08-156 | Macro > Curve & yields > Global yields | The UK row is 17 Dec (12 days old), marked only by the date and an asterisk; DE and CA are 24 Dec, AU 23 Dec, JP 25 Dec. Needs a stale chip on rows older than two business days. | STALE | FREE | FIXED |
| C08-157 | Macro > Curve & yields > Global yields | The three narrower views leave 60 to 75% of the card empty. | LAYOUT | FREE | LATER: does not change the morning read |
| C08-158 | Macro > Curve & yields > Global yields | No sentence above the table saying the usable fact ("every gap moved the dollar's way over 20 days; the currencies followed"). | MISSING | FREE | BUILT 31 Dec |
| C08-159 | Macro > Curve & yields > Real-yield layer | The decomposition line gives the 10-year breakeven "+5bp" and nominal "+19bp" over 20 prints (to 24 Dec), while the table two lines above gives the breakeven "+2" (to 28 Dec) and the curve cards give the nominal 10-year 20D as +10bp. | CONTRADICTION | FREE | FIXED |
| C08-160 | Macro > Curve & yields > Real-yield layer | Australia's 10-year indexed row is 13 days old ("13D OLD"). | STALE | FREE | LABELLED |
| C08-161 | Macro > Curve & yields > Real-yield layer | UK index-linked real yields are "not captured", though the BoE yield-curve files the site already downloads hold them. | MISSING | FREE | WISH: Needs the index-linked part of the Bank of England files read. |
| C08-162 | Macro > Curve & yields > Real-yield layer | No real-yield gap to the US for Australia (and the UK). | MISSING | FREE | WISH: Needs more real-yield series. |
| C08-163 | Macro > Curve & yields > Real-yield layer | The fold bar title is 130 characters and chips are cut off. | LAYOUT | FREE | FIXED |
| C08-164 | Macro > Curve & yields > Real-yield layer | One of the few panels with a clear regime read; open by default would be justified. | MOVE | FREE | FIXED |
| C08-165 | Macro > Curve & yields > US 10-year term premium | Dated 2026-12-18, 11 days old, with no stale chip. | STALE | FREE | FIXED |
| C08-166 | Macro > Curve & yields > US 10-year term premium | One small unlabelled sparkline with no dated axis; the rest of the card is empty. | LAYOUT | FREE | FIXED |
| C08-167 | Macro > Curve & yields > US 10-year term premium | Could be a row in the Real-yield layer. | MOVE | FREE | FIXED |
| C08-168 | Macro > Curve & yields > US 10-year term premium | No ACM (New York Fed) term premium beside Kim-Wright. | MISSING | FREE | WISH: A second term-premium model is specialist detail. |
| C08-169 | Macro > Curve & yields > Japan: the JGB shock card | The chart lacks dates on its x axis. | LAYOUT | FREE | FIXED |
| C08-170 | Macro > Curve & yields > Japan: the JGB shock card | No same three lights for gilts and Bunds, and no USDJPY 5-session move beside the lights. | MISSING | FREE | WISH: New tested lights for two more markets. |
| C08-171 | Macro > Curve & yields > 5y5y forward breakeven | No dates on the x axis. | LAYOUT | FREE | FIXED |
| C08-172 | Macro > Curve & yields > 5y5y forward breakeven | Belongs inside the Real-yield layer (it is a breakeven); merge. | MOVE | FREE | FIXED |
| C08-173 | Macro > Curve & yields > Core PCE inflation | "as of 2026-11-01" is the reference month, not the release date; a reader may take it for a two-month-old print. | MISLEADING | FREE | FIXED |
| C08-174 | Macro > Curve & yields > Core PCE inflation | No x-axis dates. | LAYOUT | FREE | FIXED |
| C08-175 | Macro > Curve & yields > Core PCE inflation | An Economy panel sitting here as a stray; move it, or keep one line linking to it. | MOVE | FREE | LABELLED |
| C08-176 | Macro > Curve & yields > Fiscal events: budgets and refundings | Three of five summaries are cut mid-word ("against a still", "long-end Treasurie", "more supp"). | WORDING | FREE | FIXED |
| C08-177 | Macro > Curve & yields > Fiscal events: budgets and refundings | Nothing forward-dated: the next refunding (early February) and the next UK fiscal event are not shown. | MISSING | FREE | WISH: The Calendar takes fiscal dates; adding the next ones here can wait. |
| C08-178 | Macro > Curve & yields > Fiscal events: budgets and refundings | The summaries were not checked against the source documents. | CHECK | FREE | NOT FIXED |
| C08-179 | Macro > Curve & yields > Next Treasury auctions | "2026-12-29, 7-Year Note, $44bn" gives no time of day and no flag that it is today. | MISSING | FREE | FIXED |
| C08-180 | Macro > Curve & yields > Next Treasury auctions | A card the height of the budgets table holding one line. | LAYOUT | FREE | FIXED |
| C08-181 | Macro > Curve & yields > Next Treasury auctions | The row belongs on the Calendar and in the Rates overnight header ("today: $44bn 7-year" with its London time). | MOVE | FREE | BUILT already (31 Dec check) |
| C08-182 | Macro > Curve & yields > Next Treasury auctions | No following two weeks of announced auctions and no gilt, Bund or JGB auctions. | MISSING | FREE | WISH: Three weeks of US auctions are on the Calendar; foreign auctions need new sources. |
| C08-183 | Macro > Curve & yields > How recent auctions went | No tail, the number a desk asks for first (an estimate from the note future one minute before the deadline is possible with IBKR data already paid for). | MISSING | FREE | WISH: The tail needs paid intraday data work. |
| C08-184 | Macro > Curve & yields > How recent auctions went | Bid-to-cover has no reference (its own one-year average), and the card does not say in words that both 28 Dec sales drew less cover than November's (2.26, -0.11; 2.47, -0.18). | MISSING | FREE | WISH: The sentence is built (t/paperBoardsView.js:128); the one-year average is still missing. |
| C08-185 | Macro > Curve & yields > How recent auctions went | The auction size is missing from the table. | MISSING | FREE | FIXED |
| C08-186 | fr08 summary > faults | Evidence Book chips are cut with "…" throughout the group. | WORDING | FREE | FIXED |
| C08-187 | fr08 summary > trader's path | New Zealand is dark across the group: no pricing, no 2-year, no statement tone since July, Taylor inputs from July. | MISSING | FREE | NOT NEEDED: Owner decision 6 Dec on the 2-year, and there is no source for pricing. |
| C08-188 | fr08 summary > trader's path | No panel turns the rates picture into a statement about a pair that the bias pages could cite. | MISSING | FREE | BUILT already (31 Dec check) |
| C08-189 | fr08 summary > reorganisation | Rates & central banks (15 folds, about 17,000 px open) carries the same Fed meeting rows in six places and the BoE rows in three; proposed order: one row per bank, one pricing board with merges, pairs, tone, reference folded, curve cards moved to Curve & yields (nothing removed without the owner's yes). | MOVE | FREE | FIXED |
| C08-190 | fr08 summary > reorganisation | Curve & yields order: curve sentence and a plain US curve card, Rates overnight, Global yields, real yields (with 5y5y and term premium as rows), slopes, leg chart with a per-pair coupling table, JGB, auctions. | MOVE | FREE | FIXED |
| C08-191 | fr08 summary > missing pieces | No Fed dots against the market path at projection (SEP) meetings. | MISSING | FREE | WISH: Needs the Fed's projections stored. |
| C08-192 | fr08 summary > missing pieces | No rate-vol gauge on this page (MOVE is held elsewhere on the site). | MISSING | FREE | WISH: Bond-market vol is shown elsewhere on the site. |
| C08-193 | fr08 summary > missing pieces | No swaption vol; that needs a paid feed. | MISSING | PAID LATER | PAID LATER |
| C08-194 | fr08 summary > coverage | Not reached by the reviewer: Atlanta odds Replay, leg chart 5m and 29 other markets and six chips drawn alone, "show expired contracts", "Draw the line at the best lag", external statement links, phone layout. | CHECK | - | NOT FIXED |


## fr09 Options, Positioning, OI Replay

| ID | Where | Issue | Kind | Data | Status |
|---|---|---|---|---|---|
| C09-001 | Options > (all sections) > Header card "What the options market is positioned for" | One heading and two sentences hold 133 px at the top of all six sections, above the market bar; fold to one line or move into the market bar's hover. | LAYOUT | FREE | FIXED |
| C09-002 | Options > (all sections) > Header card | No one-line "today in this market" strip (state, nearest level each side, expected move for today). | MISSING | FREE | FIXED |
| C09-003 | Options > (all sections) > Market bar | The big price (gold 3606.0) is the price the gamma state was worked out at, while the live chart 200 px below prints "live price 3610.9": two prices 5 points apart. | CONTRADICTION | FREE | FIXED |
| C09-004 | Options > (all sections) > Market bar | The bar's price does not refresh while the tab is open and its age is not shown beside it. | STALE | FREE | FIXED |
| C09-005 | Options > (all sections) > Market bar | The grey paragraph ("Three tables compare markets and say so in their headings…") is about the page's own layout and reads as machine notes. | WORDING | FREE | FIXED |
| C09-006 | Options > The read > Live gamma chart | Gold: headline "dealers estimated short gamma" while the price candle sits in a green (long gamma) band above the chart's own ZERO GAMMA 3583.7; S&P: headline "long gamma" while price sits in the only red band. | CONTRADICTION | FREE | LABELLED |
| C09-007 | Options > The read > Live gamma chart | "EXP MOVE ↑ · 8-45DTE 3654.6" is about ±45 on gold, a different quantity from the read tile's "± 193.4"; both are called the expected move. | MISLEADING | FREE | FIXED |
| C09-008 | Options > The read > Live gamma chart | S&P: this chart names 7446.2 "CALL WALL 1"; Level orders names the same strike "call wall 2". | CONTRADICTION | FREE | FIXED |
| C09-009 | Options > The read > Live gamma chart | The warning that the lines were no better than made-up lines is only in a 5-line small-text footnote. | LAYOUT | FREE | FIXED |
| C09-010 | Options > The read > Live gamma chart | The whole-book sign change the headline is read from (3633.6 on gold) is not drawn as a line; no line on the chart corresponds to the headline. | MISSING | FREE | FIXED |
| C09-011 | Options > The read > Live gamma chart | No "expected move TODAY" pair of lines, so "exp move" does not mean one horizon. | MISSING | FREE | WISH: Today's expected range is already said in words (t/optionsLeadCore.js:69). |
| C09-012 | Options > The read > The read (six tiles) | Tile 6 prints put minus call (gold +0.55, EUR/USD +2.35, S&P +2.94) while the Options skew table on the same tab prints call minus put (RR 1M gold -1.09, EUR/USD -0.71, S&P -4.23): one quantity, two signs and two sizes, not cross-referenced. | CONTRADICTION | FREE | FIXED |
| C09-013 | Options > The read > The read (six tiles) | S&P tile 2: "put wall" 6546.5 is 11.7% below price on a 2-day expiry (the tile itself says "out of reach"); the 2–7DTE put wall 2 is 7396.2. | MISLEADING | FREE | FIXED |
| C09-014 | Options > The read > The read (six tiles) | EUR/USD tile 2: "put wall +0.00%" (a plus sign on a wall that is at the price). | WORDING | FREE | FIXED |
| C09-015 | Options > The read > The read (six tiles) | "Main expiry" is a 2-day weekly on the S&P and 28 days on gold, so "how far" and "ATM vol" are not comparable across markets and the heading does not warn. | MISLEADING | FREE | FIXED |
| C09-016 | Options > The read > The read (six tiles) | Tile 1 is never a day's move ("Not one day's move"): "how far today" is not answered; add the implied one-day move beside the forecast one-day size (gold about 1.2% against 1.18%; S&P about 0.65% against 1.02%). | MISSING | FREE | FIXED |
| C09-017 | Options > Levels > Option lines | Gold and EUR/USD show only today's max pain (3602.0; 1.0690); the main-expiry max pain the Pair page prints (3817.02; 1.11654) never appears here, though the Pair card says "The same figures as the Options tab". | CONTRADICTION | FREE | FIXED |
| C09-018 | Options > Levels > Option lines | The footnote says the gamma sign "changes at 3634.1 (+0.71%)… price read 09:46" against the tile's "3633.6 (+0.77%) … 09:51": the same whole-book number prints two values on one visit. | CONTRADICTION | FREE | FIXED |
| C09-019 | Options > Levels > Option lines | The distance unit changes by market ($, pips, points) with no σ column, while every other levels panel uses σ. | MISSING | FREE | FIXED |
| C09-020 | Options > Levels > Option lines | "Touch 4h" is labelled calibrated Monte Carlo in the hover; the Day ahead panel says its reach numbers "have never been scored". | CONTRADICTION | FREE | FIXED |
| C09-021 | Options > Levels > Option lines | "NOT SHOWN" as an evidence chip is unclear English (means not shown to pin price); rename "NO PIN FOUND". | WORDING | FREE | FIXED |
| C09-022 | Options > Levels > Option lines | The two footnotes are 9 lines of small text. | LAYOUT | FREE | FIXED |
| C09-023 | Options > Levels > Option lines | Overlaps S/R zones and OI Replay's levels table; there is no single shared level list with fixed names. | MOVE | FREE | FIXED |
| C09-024 | Options > Levels > Zones near price | "From spot" is from the 06:45 snapshot spot (3609.1), not the price in the bar, with no time on it; no date on the panel. | MISLEADING | FREE | FIXED |
| C09-025 | Options > Levels > Zones near price | EUR/USD shows "mostly from: later" on every row, hiding that the weight is the 10-day main expiry. | MISLEADING | FREE | FIXED |
| C09-026 | Options > Levels > Zones near price | Three rows on gold with no size number; size bars have no scale; the card uses a third of the width. | LAYOUT | FREE | FIXED |
| C09-027 | Options > Levels > Zones near price | Repeats Option lines; fold into it as a "zone" tag on the rows. | MOVE | FREE | FIXED |
| C09-028 | Options > Levels > What each level is made of | No x-axis scale or unit; bar length is unlabelled; numbers only in hovers; no date. | LAYOUT | FREE | FIXED |
| C09-029 | Options > Levels > What each level is made of | Legend entries "2–7 days" and "undated" are unused on gold. | LAYOUT | FREE | FIXED |
| C09-030 | Options > Levels > What each level is made of | One of three pictures of gamma by price in three sections (with Gamma by price level and Strike against expiry); merge as one card with a view switch. | MOVE | FREE | BUILT already (31 Dec check) |
| C09-031 | Options > Levels > What each level is made of | The band holding the price is not marked with the price, and the share of the book each band holds is not shown. | MISSING | FREE | FIXED |
| C09-032 | Options > Levels > S/R zones | "one day's size 42.6" here against "one-day move 45.58" in OI Replay's Selected day for the same day (after and before the event adjustment), so a level is "0.47σ away" here and "-0.53 day-moves" there. | CONTRADICTION | FREE | LABELLED |
| C09-033 | Options > Levels > S/R zones | Three σ units in one tab: the same gold GEX flip is "0.86σ" here (day σ) and "+0.2σ" on the Terrain (expiry σ); name one σ definition in the header. | CONTRADICTION | FREE | LABELLED |
| C09-034 | Options > Levels > S/R zones | S&P rows: "1 · forecast, iv" and "2 · forecast, iv, profile": the family count is one short of the list beside it. | WRONG | FREE | FIXED |
| C09-035 | Options > Levels > S/R zones | S&P "Support T4 7376.7–7376.7" is a range with equal ends. | WORDING | FREE | FIXED |
| C09-036 | Options > Levels > S/R zones | The EUR/USD strip says "COT oversold (specs crowded short)" while the Positioning tab's state is "Crowded, trend still running · NULL": "oversold" implies a reversal the site's own test rejected. | CONTRADICTION | FREE | FIXED |
| C09-037 | Options > Levels > S/R zones | The strip repeats COT twice ("COT 46th pct balanced… · COT neutral, 46th pct 3y") and is a run-on of nine facts; break into chips. | WORDING | FREE | FIXED |
| C09-038 | Options > Levels > S/R zones | The READ TODAY column is clipped at the right edge on all three markets ("held ×1, last he", "untouche", "★ candidate, being tested forwar") and so is the spot row ("before its event adjustmen"). | LAYOUT | FREE | FIXED |
| C09-039 | Options > Levels > S/R zones | It is the synthesis and should lead Levels, with Option lines following as the detail. | MOVE | FREE | FIXED |
| C09-040 | Options > Levels > Level orders (textbook) | S&P "call wall 2" 7446.2 is "CALL WALL 1" on the live chart and in OI Replay. | CONTRADICTION | FREE | FIXED |
| C09-041 | Options > Levels > Level orders (textbook) | "CALL WALL 1 is 1.5σ away, beyond reach (1.5σ)" reads as a contradiction (rounding at the threshold). | WORDING | FREE | FIXED |
| C09-042 | Options > Levels > Level orders (textbook) | The panel says the walls are "the nearest large strike each side"; on the S&P the read tile's put wall is 868 points away. | CONTRADICTION | FREE | FIXED |
| C09-043 | Options > Levels > Level orders (textbook) | A bold entry, stop, target and "R:R 5.0" is the most trade-like object in the slice, on levels the same card calls no better than placebo and a playbook that averaged -0.03R; fold behind "show the shadow orders". | MISLEADING | FREE | FIXED |
| C09-044 | Options > Levels > Level orders (textbook) | The card says "Plan written for 2026-12-29" and "kept unchanged while it is scored", yet gold showed BUY 3587.0 ("put wall 2") at 09:51 and SELL 3612.0 / BUY 3537.0 ("put wall 2") about 11:00 after price fell: the orders are re-derived as price crosses strikes (EUR/USD likewise). | CONTRADICTION | FREE | FIXED |
| C09-045 | Options > Levels > Level orders (textbook) | Dow shows "SELL limit entry 50678.1, at call wall 1" under "no gamma read: only 41 contracts are open". | WRONG | FREE | LABELLED |
| C09-046 | Options > Levels > Level orders (textbook) | Three paragraphs of method text under the red notice. | LAYOUT | FREE | FIXED |
| C09-047 | Options > Levels > Level orders (textbook) | The forward record itself (n, average R to date) is not on the card. | MISSING | FREE | NOT NEEDED: These levels tested no better than chance and are folded. |
| C09-048 | Options > Dealers > Dealer gamma | USD/CAD: "DEALERS SHORT GAMMA … fall 1% sell 879, rise 1% sell 420": a seller on both sides under a short-gamma label, unexplained. | CHECK | FREE | FIXED |
| C09-049 | Options > Dealers > Dealer gamma | Header says "captured 29 Dec 07:08; price read 29 Dec 09:46" while the cards say 06:45 and 09:51: two capture times for one book. | CONTRADICTION | FREE | FIXED |
| C09-050 | Options > Dealers > Dealer gamma | Gold's flip price reads 3633.6 on the card, 3634.1 in the lines footnote, and "TURNS AT 3629.2" / "today's vol 3614.7" on the hedge-flow panel below. | CONTRADICTION | FREE | FIXED |
| C09-051 | Options > Dealers > Dealer gamma | The same gamma state is printed in six or seven places (read tile, lines footnote, S/R strip, orders, put/call cards, Pair card), read at up to three different minutes. | CONTRADICTION | FREE | FIXED |
| C09-052 | Options > Dealers > Dealer gamma | No history of the state (days in this state, last flip date) and no distance to the sign change in day-σ. | MISSING | FREE | WISH: Needs stored history of the dealer state. |
| C09-053 | Options > Dealers > Dealer hedge flow | Gold shows a fifth and sixth "where it turns" price (3629.2 and 3614.7) beside 3633.6, 3620.4, 3643.4 and 3583.7; no reader can hold six, and none is ranked. | CONTRADICTION | FREE | FIXED |
| C09-054 | Options > Dealers > Dealer hedge flow | On gold it says "the range effect was tested on FX and did not carry" while the gold card above says the gold test was "too uncertain to call". | CONTRADICTION | FREE | FIXED |
| C09-055 | Options > Dealers > Dealer hedge flow | The spot label 3609.1 is the snapshot, not the bar's price; no date on the panel. | MISLEADING | FREE | FIXED |
| C09-056 | Options > Dealers > Dealer hedge flow | Charts have no y-axis scale or unit (USD); the second chart's four lines are nearly on top of each other; the whole-book sign change is not on the x-axis. | LAYOUT | FREE | FIXED |
| C09-057 | Options > Dealers > Dealer hedge flow | Fold under Dealer gamma as "more". | MOVE | FREE | FIXED |
| C09-058 | Options > Dealers > Gamma by price level | "spot" is printed on two rows (3622.0 and 3596.2). | WRONG | FREE | FIXED |
| C09-059 | Options > Dealers > Gamma by price level | "max pain" here is the main-expiry one (3817) with no number and no book named, while the lines table's max pain is 3602.0. | CONTRADICTION | FREE | FIXED |
| C09-060 | Options > Dealers > Gamma by price level | Band centres (3622.0, 3596.2) differ from the Greek layers' (3623.3, 3595.0): two grids for one book. | CONTRADICTION | FREE | FIXED |
| C09-061 | Options > Dealers > Gamma by price level | No scale, no date; labels at the far right are easy to miss and carry no prices or book. | LAYOUT | FREE | FIXED |
| C09-062 | Options > Dealers > Greek layers | Units of GEX and DEX are not stated anywhere; no scale; no date. | MISSING | FREE | FIXED |
| C09-063 | Options > Dealers > Greek layers | Half the card is empty between the two default columns. | LAYOUT | FREE | FIXED |
| C09-064 | Options > Dealers > Greek layers | No one-line read of what the selected layer says today. | MISSING | FREE | FIXED |
| C09-065 | Options > Dealers > Greek layers | Reference material; fold under Dealers. | MOVE | FREE | FIXED |
| C09-066 | Options > Dealers > Calls against puts | Gold's change "calls -109810, puts -57251" is a third of the book leaving in one settlement (an expiry rolling off), printed without a word and without thousands separators. | MISLEADING | FREE | FIXED |
| C09-067 | Options > Dealers > Calls against puts | "5 of 7 markets" when the selector lists 17: ten markets have no card and the panel does not say why. | MISSING | FREE | FIXED |
| C09-068 | Options > Dealers > Calls against puts | S&P "front 0d" here; the read tile's main expiry is 2d. | CONTRADICTION | FREE | FIXED |
| C09-069 | Options > Dealers > Calls against puts | The Path panel prints C/P (calls ÷ puts, 1.42 for gold's 28d) while this prints puts per call (0.53): opposite ratios in one tab. | CONTRADICTION | FREE | FIXED |
| C09-070 | Options > Dealers > Calls against puts | The sparkline under each gauge is drawn from 2 points ("history: 2 of 20 settlements"), a straight line; hide it until it has the history. | BROKEN | FREE | FIXED |
| C09-071 | Options > Dealers > Calls against puts | Text wraps awkwardly in the narrow cards. | LAYOUT | FREE | FIXED |
| C09-072 | Options > Vol & structure > The terrain | EUR/USD shows "put wall -0.0σ". | WORDING | FREE | FIXED |
| C09-073 | Options > Vol & structure > The terrain | Footnote "All the greeks (vanna, charm, vega, delta flow) for this market are in OI Lab" is out of date: they are two sections away on this tab. | WRONG | FREE | FIXED |
| C09-074 | Options > Vol & structure > The terrain | S&P smile lines are the 24 Dec IBKR pull drawn against today's levels. | STALE | FREE | LABELLED |
| C09-075 | Options > Vol & structure > The terrain | The only levels panel without an evidence chip. | MISSING | FREE | FIXED |
| C09-076 | Options > Vol & structure > The terrain | EUR/USD: the PUT WALL label is printed over the SNAPSHOT SPOT label. | LAYOUT | FREE | FIXED |
| C09-077 | Options > Vol & structure > The terrain | Ten controls in the header row (3 expiry pills + 6 replay buttons); group the replays behind one menu. | LAYOUT | FREE | FIXED |
| C09-078 | Options > Vol & structure > The terrain | It is a levels panel, not a vol panel: move to Levels, or lead Vol with skew and keep this second. | MOVE | FREE | BUILT already (31 Dec check) |
| C09-079 | Options > Vol & structure > The IV smile (index class) | The index option chain is five days old ("IBKR CHAIN PULLED 5 DAYS AGO · VERY STALE … Cboe refused its option chain (error 403)"); the laptop pull last ran 24 Dec. Restart the pull (free); if Cboe keeps refusing, IBKR/OPRA index options data (paid, a few pounds a month). | BROKEN | FREE | LABELLED |
| C09-080 | Options > Vol & structure > The IV smile (index class) | Its 2d ATM vol of 7.4% sits beside the read tile's 12.2% for the 2-day main expiry and the skew table's 12.1. | CONTRADICTION | FREE | LABELLED |
| C09-081 | Options > Vol & structure > The IV smile (index class) | 13 near-overlapping curves; reference labels collide at the right edge (IV90/HV10/IV60 within 1 point). | LAYOUT | FREE | LATER: does not change the morning read |
| C09-082 | Options > Vol & structure > The IV smile (index class) | Gold and FX have no smile panel ("Not covered: IV smile") although the terrain draws CME smiles for them. | MISSING | FREE | WISH: Needs new smile panels. |
| C09-083 | Options > Vol & structure > The IV smile (index class) | When stale by more than 2 days it still draws levels; should show the term structure only. | MISLEADING | FREE | LABELLED |
| C09-084 | Options > Vol & structure > Options skew | The footnote lists failures in machine words: "EUR 1w (6 calls / 6 puts with greeks: too thin (no options data?))" eight times. | WORDING | FREE | FIXED |
| C09-085 | Options > Vol & structure > Options skew | The footnote defines "pair RR" and "Slope", neither of which is a column name (the column is "1W − 1M"). | WORDING | FREE | FIXED |
| C09-086 | Options > Vol & structure > Options skew | 1W−1M of -6.72 on WTI and -2.61 on gold look large for an ATM term slope and deserve a check. | CHECK | FREE | NOT A FAULT |
| C09-087 | Options > Vol & structure > Options skew | Percentile is "–" for five of eight FX rows. | MISSING | FREE | LABELLED |
| C09-088 | Options > Vol & structure > Options skew | No evidence chip here, though read tile 6 says the direction use is ruled out. | MISSING | FREE | FIXED |
| C09-089 | Options > Vol & structure > Options skew | Footnote is a text wall; the table uses 60% of the width. | LAYOUT | FREE | LATER: does not change the morning read |
| C09-090 | Options > Vol & structure > Options skew | Should lead Vol & structure. | MOVE | FREE | BUILT already (31 Dec check) |
| C09-091 | Options > Vol & structure > Options skew | No implied against realised vol per market (vol risk premium) and no 1-year ATM vol percentile. | MISSING | FREE | WISH: The percentile needs history; the implied-against-realised line is planned on Pair (B04-131). |
| C09-092 | Options > Vol & structure > Fear gauge (VIX) | "VIX 15.4", "VIX 3-month 18.3", ratio "0.85": 15.4 ÷ 18.3 = 0.84 from the displayed figures (rounding of inputs). | WRONG | FREE | FIXED |
| C09-093 | Options > Vol & structure > Fear gauge (VIX) | Sparklines have no axis; a third of the card is empty; no evidence chip. | LAYOUT | FREE | FIXED |
| C09-094 | Options > Vol & structure > Fear gauge (VIX) | Duplicates the VIX shown on Today and Macro. | MOVE | FREE | FIXED |
| C09-095 | Options > Vol & structure > Fear gauge (VIX) | No VVIX and no VIX futures curve beside it. | MISSING | FREE | WISH: Needs two more vol series. |
| C09-096 | Options > Vol & structure > Strike against expiry | The row list is broken: gold lists 3612.0, 3612.2, 3612.7, 3612.9 as four rows (one real strike shifted by each expiry's futures gap); S&P prints every strike twice with the same label (7446.2, 7446.2 …), the second row empty; EUR/USD pairs 1.0666/1.0665. Group rows by the listed strike. | BROKEN | FREE | FIXED |
| C09-097 | Options > Vol & structure > Strike against expiry | Dark-on-dark cells, no legend scale, no date; the grid is mostly empty. | LAYOUT | FREE | FIXED |
| C09-098 | Options > Vol & structure > Strike against expiry | Merge into the one "gamma by price" card (view: by expiry). | MOVE | FREE | BUILT already (31 Dec check) |
| C09-099 | Options > Path & time > The path | "C/P" is calls ÷ puts, opposite to every other ratio on the tab. | CONTRADICTION | FREE | FIXED |
| C09-100 | Options > Path & time > The path | Tiny books print absurd ratios: EUR/USD 22 Jan C/P 20.53, 25 Jan 301.00, 11 Jan 0.01; show "–" under about 500 contracts. | MISLEADING | FREE | FIXED |
| C09-101 | Options > Path & time > The path | Gold's 26 Jan expiry holds 94,311 calls / 66,390 puts here; the core book for the same expiry (OGG7) holds 130,732 / 68,626. | CONTRADICTION | FREE | LABELLED |
| C09-102 | Options > Path & time > The path | Gold lists 7 expiries from 10d while the read tile says 10 expiries; today's expiry (8% of gamma) is absent. | CONTRADICTION | FREE | LABELLED |
| C09-103 | Options > Path & time > The path | S&P 0d "biggest strike 5,971 (3.3% of OI)" is 19% below price and reads oddly as the day's biggest strike. | MISLEADING | FREE | FIXED |
| C09-104 | Options > Path & time > The path | The table is 1,300–2,300 px tall on EUR/USD and S&P, mostly "small book"; "hide small books" should be on by default. | LAYOUT | FREE | FIXED |
| C09-105 | Options > Path & time > The day ahead | The band is drawn wrongly on all three markets: widest at "now" and crossing itself like a bow-tie (gold 3601–3611 at now, pinching at +30m); a simulated cone must start at the price and widen. | BROKEN | FREE | FIXED |
| C09-106 | Options > Path & time > The day ahead | Option levels inside the plotted range are not drawn (EUR/USD put wall 1.0665 two pips from price; gold 3602.0 and 3612.0 at 09:51); later one level appeared ("3587.0 60%"). | BROKEN | FREE | FIXED |
| C09-107 | Options > Path & time > The day ahead | The panel renders wrongly and does not say so; 40% of the card is empty. | LAYOUT | FREE | FIXED |
| C09-108 | Options > Path & time > The day ahead | The "NEXT 4 H" click did not change the view in the reviewer's harness (not judged). | CHECK | FREE | NOT A FAULT |
| C09-109 | Options > Path & time > The day ahead | The 1h and 4h half-widths are not printed as numbers. | MISSING | FREE | FIXED |
| C09-110 | Options > Path & time > When the gamma expires | "Gold is everything expiring within three days" means the colour; on the Gold market it reads as a statement about gold (say "amber"). | WORDING | FREE | FIXED |
| C09-111 | Options > Path & time > When the gamma expires | EUR/USD's 10-day main expiry (39% of open interest) is hidden inside "later 82%"; give the main expiry its own block. | MISLEADING | FREE | FIXED |
| C09-112 | Options > Path & time > When the gamma expires | No evidence chip; belongs on The read as a chip beside the gamma state ("x% of gamma expires within three days"). | MOVE | FREE | FIXED |
| C09-113 | Options > Path & time > Through the day | Gold tile says "GAMMA AT PRICE, NOW: long" while every other panel on the tab says dealers are short gamma on gold (nearest strike against whole book); rename "gamma at the nearest strike". | CONTRADICTION | FREE | FIXED |
| C09-114 | Options > Path & time > Through the day | "not carried on this market" is unclear English. | WORDING | FREE | FIXED |
| C09-115 | Options > Path & time > Through the day | No time on the panel and "+0h" is not given a clock time (London). | MISSING | FREE | FIXED |
| C09-116 | Options > Path & time > Through the day | Heat maps are fine-striped and hard to read, with no colour scale. | LAYOUT | FREE | FIXED |
| C09-117 | Options > Path & time > Through the day | A what-if with no morning use; fold as reference. | MOVE | FREE | FIXED |
| C09-118 | Options > Export > Exports | "the same block the OI Analytics export button produces" and "C+Z" are internal names. | WORDING | FREE | FIXED |
| C09-119 | Options > Export > Exports | Does not say in plain words which TradingView indicator each paste needs. | MISSING | FREE | FIXED |
| C09-120 | Pair > (market) > Options · positioning and lines | The hover says "The same figures as the Options tab", but the Options tab never prints gold's 3817.02 or the euro's 1.11654 as max pain (its tables show today's: 3602.0, 1.0690). | CONTRADICTION | FREE | FIXED |
| C09-121 | Pair > (market) > Options · positioning and lines | Prices here have two more decimals than the read tile (3787.02 against 3787.0). | WORDING | FREE | FIXED |
| C09-122 | Pair > (market) > Options · positioning and lines | Does not carry the expected move or the skew reading (two of the six questions). | MISSING | FREE | BUILT 31 Dec |
| C09-123 | Positioning > Retail crowd | No date or time anywhere on the panel. | MISSING | FREE | FIXED |
| C09-124 | Positioning > Retail crowd | The 24h change ("+6.0", "+11.5") has no unit (percentage points). | MISSING | FREE | FIXED |
| C09-125 | Positioning > Retail crowd | No tested/untested mark: the only panel in the tab without one. | MISSING | FREE | FIXED |
| C09-126 | Positioning > Retail crowd | Second row of donuts is half empty; no indices, oil or NQ in the list. | MISSING | FREE | WISH: The feed has few other markets. |
| C09-127 | Positioning > Retail crowd | No retail lean against price trend (the contrarian read, testable from held history). | MISSING | FREE | WISH: Needs a test before it can be read. |
| C09-128 | Positioning > COT: speculators against the trend | Header says "report 2026-12-21 · next (23 Dec data) due Mon 28 Dec (holiday week, may move)" on Tue 29 Dec: the due date has passed and the panel does not say the report is late; the age (8 days) is given as a date, not an age. | STALE | FREE | FIXED |
| C09-129 | Positioning > COT: speculators against the trend | Footnote example "NQ at the 85th percentile in a falling market reads 15" beside a row that says NQ 83 → 17. | CONTRADICTION | FREE | FIXED |
| C09-130 | Positioning > COT: speculators against the trend | GBP is "crowded short" on a net position of -0.7% of open interest (a percentile fact that reads oddly). | MISLEADING | FREE | FIXED |
| C09-131 | Positioning > COT: speculators against the trend | Row order is neither alphabetical nor by stretch. | LAYOUT | FREE | FIXED |
| C09-132 | Positioning > COT: speculators against the trend | Should lead the tab. | MOVE | FREE | FIXED |
| C09-133 | Positioning > COT: speculators against the trend | No column for the weekly change in contracts. | MISSING | FREE | BUILT 31 Dec |
| C09-134 | Positioning > Positioning history | Market names differ from the table above it (EUR against EURUSD, ES (S&P500) against SPX500). | WORDING | FREE | FIXED |
| C09-135 | Positioning > Positioning history | No evidence chip, and no price overlaid on each sparkline to show "crowded with the trend". | MISSING | FREE | WISH: Price behind each small line is a drawing extra. |
| C09-136 | Positioning > Futures positioning table | The card has no title and no report date. | MISSING | FREE | NOT A FAULT |
| C09-137 | Positioning > Futures positioning table | Worth a check: BITCOIN percentile 92 with a share of -29.9% after a -24.3pp 4-week fall; WHEAT percentile 61 with z -0.1; COFFEE percentile 3 on a +5.2% net long. | CHECK | FREE | NOT A FAULT |
| C09-138 | Positioning > Futures positioning table | The percentile bar is one flat block per row rather than a position on 0–100; the card is 1,470 px tall. | LAYOUT | FREE | FIXED |
| C09-139 | Positioning > Futures positioning table | No asset managers against leveraged funds split (free from the CFTC) and no open-interest change. | MISSING | FREE | WISH: Needs another CFTC split. |
| C09-140 | OI Replay > Toolbar and status | With futures candles the count drops to 5 days and the selected day silently becomes Mon 28 Dec, with no reason given. | MISLEADING | FREE | LABELLED |
| C09-141 | OI Replay > Toolbar and status | Loads in about 30 seconds. | LAYOUT | FREE | LATER: does not change the morning read |
| C09-142 | OI Replay > Chart | Gold's headline zero gamma moved from 3,649.84 (28 Dec) to 3,583.68 (29 Dec), 66 points in one capture, because the "strongest book" changed from 0–1d to 8–45d; nothing on the site says so. | MISLEADING | FREE | LABELLED |
| C09-143 | OI Replay > Chart | Bot trade marks ("bot pin +0.47R") are a backtest and labelled so in the hover only. | MISLEADING | FREE | FIXED |
| C09-144 | OI Replay > Chart | Crowded: family chips sit over the top-left labels, labels overlap ("Vanna flip +3 3,618.27" over a line), today's column is a sliver. | LAYOUT | FREE | FIXED |
| C09-145 | OI Replay > Chart | Book bars put calls left (red) and puts right (green), the reverse of the Terrain (calls right, blue). | CONTRADICTION | FREE | FIXED |
| C09-146 | OI Replay > Chart | No "level stability" strip: how far each headline level moved since yesterday. | MISSING | FREE | WISH: A new strip on a history tool. |
| C09-147 | OI Replay > Capture days strip | Weekends (Sat/Sun) are listed as capture days "not loaded". | WRONG | FREE | FIXED |
| C09-148 | OI Replay > Capture days strip | Unloaded days are tiny grey dashes and the six loaded bars are at the far right. | LAYOUT | FREE | FIXED |
| C09-149 | OI Replay > Strikes through the day | The sentence says the 3,630 puts rose "+$28.4m"; its own table row gives +$2.1m + $26.4m = $28.5m (rounding). | CONTRADICTION | FREE | FIXED |
| C09-150 | OI Replay > Strikes through the day | Prices are futures strikes (3,630) while the rest of the tab is in spot terms (3,617); not said on the panel. | MISLEADING | FREE | FIXED |
| C09-151 | OI Replay > Strikes through the day | "The last capture is 67 minutes old" at the time read (shown in amber). | STALE | FREE | NOT A FAULT |
| C09-152 | OI Replay > Strikes through the day | The calls-against-puts mini chart is a flat band and adds nothing. | LAYOUT | FREE | LATER: does not change the morning read |
| C09-153 | OI Replay > Strikes through the day | A today panel buried under a history tool; move or mirror it to Options > The read or Dealers. | MOVE | FREE | WISH: A move of one panel. |
| C09-154 | OI Replay > Layers popup | Lists "Zero gamma", "GEX flip" and "Gamma flip" as three separate types with no glossary, yet the levels table names gamma-flip prices "GEX FLIP · 8–45d". | CONTRADICTION | FREE | FIXED |
| C09-155 | OI Replay > Selected day | The prices the Options tab calls "Gamma flip, strike by strike" (gold 3620.4 and 3590.1) are called "GEX FLIP · 8–45d/46+d" and "GEX FLIP · 0–1d" here, while on Options "GEX flip" is a different sum (3643.4): one name, two meanings across two tabs. | CONTRADICTION | FREE | FIXED |
| C09-156 | OI Replay > Selected day | S&P "MAX PAIN · 0–1d 7,371.4" here against "Max pain today 7391.5" in Option lines and S/R zones: 20 points apart. | CONTRADICTION | FREE | LABELLED |
| C09-157 | OI Replay > Selected day | Book labels differ for one strike: gold 3,587.23 is "PUT WALL 2 +0–1d" here and "PUT WALL 2 · 8-45DTE" on the live chart; S&P 7,446.4 is "CALL WALL 1 +0–1d/8–45d" here and "CALL WALL 1 · 2-7DTE" there. | CONTRADICTION | FREE | FIXED |
| C09-158 | OI Replay > Selected day | The note says main-expiry walls are "the rows ending in a day count, such as '29DTE'": no such row is in either table. | WRONG | FREE | FIXED |
| C09-159 | OI Replay > Selected day | With futures candles the ghost table changes to 41% real against 56% ghost from 57% against 57% with spot candles: the headline comparison depends on the candle source and the panel does not flag it. | CONTRADICTION | FREE | LABELLED |
| C09-160 | OI Replay > Selected day | "1 trades" (grammar). | WORDING | FREE | FIXED |
| C09-161 | OI Replay > Selected day | The levels table sits in a short scroll box showing 9 of 14 rows with names cut off ("GEX FLIP · 8–45d…", "ZERO GAMMA · 8–4…", "LONG-GAMMA NODE …"); the pane is 420 px wide. | LAYOUT | FREE | FIXED |
| C09-162 | OI Replay > Replay bar | No London-open jump button beside NEW YORK. | MISSING | FREE | FIXED |
| C09-163 | OI Replay > Practice ticket | Stop and target chips inherit the mislabelled "GEX FLIP" names and one chip is cut ("PUT WALL 2 +0–1d/…"). | WORDING | FREE | FIXED |
| C09-164 | OI Replay > Practice ticket | The practice record is not scored against the bot's NULL result on the same days. | MISSING | FREE | WISH: A practice-tool extra. |
| C09-165 | Options > Terrain header > replay windows (OI over time, Level walk, OI gauge, Path replay) | The OI gauge opens on day 1 (20 Aug) and the Path replay on step 1 of 3,580 (3 Nov), not the latest day. | LAYOUT | FREE | FIXED |
| C09-166 | Options > Terrain header > replay windows | "OI over time" still read "Loading the history we hold…" 12 seconds after opening, with no spinner count or loading time. | BROKEN | FREE | FIXED |
| C09-167 | Options > Terrain header > replay windows | Six buttons crowd the Terrain header; the level-walk tally ("level touched 80% … mirror touched 76%") deserves a one-line mention on Option lines. | MOVE | FREE | WISH: Tidying a header. |
| C09-168 | Options > Terrain header > Drill a level | Nothing loaded in 12 seconds ("Reading the stored captures…"). | BROKEN | FREE | FIXED |
| C09-169 | Options > Terrain header > Drill a level | It opened on top of the previous replay window, which had not closed (two stacked modals). | BROKEN | FREE | FIXED |
| C09-170 | Options > Terrain header > IV smile replay | The GLD chain archive ends Thu 19 Nov, nearly six weeks ago, said only in small print with no chip; restart the chain capture. | STALE | FREE | LABELLED |
| C09-171 | Options > Terrain header > IV smile replay | Opens on the oldest step ("Mon 19 Oct · step 1 of 24"). | LAYOUT | FREE | FIXED |
| C09-172 | Options > Terrain header > Ghost walk | Not loaded in 12 seconds ("Loading the history we hold…"). | BROKEN | FREE | FIXED |
| C09-173 | Options > Terrain header > Ghost walk | If it loads, its "today so far against the expected range" belongs on The read (the "how far today" view the tab lacks). | MOVE | FREE | BUILT already (31 Dec check) |
| C09-174 | fr09 summary > trader's path | Gold shows seven different prices for where the gamma state flips (3583.7, 3590.1, 3614.7, 3620.4, 3629.2, 3633.6, 3643.4), none ranked; needs a flip ladder with the whole-book sign change as the headline. | CONTRADICTION | FREE | FIXED |
| C09-175 | fr09 summary > trader's path | Three or four call walls, put walls and max pains per market by book, with no single "the" level. | CONTRADICTION | FREE | FIXED |
| C09-176 | fr09 summary > trader's path | "What changed in the book since yesterday" is only inside OI Replay and only by eye; no per-market summary of level moves and open interest that left or arrived. | MISSING | FREE | WISH: Needs a day-on-day comparison of the book. |
| C09-177 | fr09 summary > missing pieces | No event overlay showing which expiries span the next high-impact release. | MISSING | FREE | WISH: Needs expiries joined to the calendar. |
| C09-178 | fr09 summary > reorganisation | The level set is printed three times with three naming schemes (Option lines, S/R zones, OI Replay levels); one shared level list (name, book, price) should feed all three and the Pair card. | MOVE | FREE | FIXED |
| C09-179 | fr09 summary > coverage | Not reached by the reviewer: three replay windows unseen; other Terrain views, chart bar sizes, Path selectors, Greek layers one at a time, OI Replay flow views, blind day, longer history; markets other than Gold, EUR/USD and S&P 500; the Chart tab's own option lines. | CHECK | - | NOTE: about what the review covered, not a fault |


## fr10 Calendar, News, Helix Live, Record, More

| ID | Where | Issue | Kind | Data | Status |
|---|---|---|---|---|---|
| C10-001 | Calendar > Central-bank decision cards | Nothing is drawn (height 0, no text) when there is no decision in ten days, so a reader cannot tell "none" from "failed to load"; show one line ("No central-bank decision in the next 10 days; next: BoJ Fri 22 Jan, Fed Wed 27 Jan"). | BROKEN | FREE | FIXED |
| C10-002 | Calendar > Economic calendar grid | The consensus column is empty on every upcoming high and medium row, including next week's US payrolls, CPI and ISM; only "Prev." is filled, while low-tier rows carry consensus (HPI 0.1%, Chicago PMI 56.2). | MISSING | FREE | PAID LATER |
| C10-003 | Calendar > Economic calendar grid | Duplicate rows for one release with different numbers: "13:30 CA GDP 0.2% (prev -0.2%)", "13:30 CA GDP m/m 0.2% (prev -0.3%)" and "13:31 CA GDP -0.1% (prev 0.2%)"; "JP CPI Tokyo Ex Food & Energy 2.4%" and "... Ex Food and Energy -0.1%"; "JP Tokyo Core CPI 3.1%" and "JP Tokyo CPI 3.1%". De-duplicate the two feeds. | CONTRADICTION | FREE | FIXED |
| C10-004 | Calendar > Economic calendar grid | The same print reads as released and as awaited with two previous values: "JP Retail Sales actual 2.2%, cons 2.7%, prev 3.7%" and "JP Retail Sales y/y AWAITING cons 2.7% prev 3.6%"; "JP Industrial Production 0.2% ... prev -1.4%" and "JP Prelim Industrial Production m/m AWAITING ... prev -1.6%". | CONTRADICTION | FREE | FIXED |
| C10-005 | Calendar > Economic calendar grid | "US Goods Trade Balance AWAITING, cons -145.7B" (Mon 28 Dec 13:30) is still awaited 20 hours later, while the News tab carries "US advanced good trade balance -162.7B vs -147.2B estimate": actual missing and consensus differs. | CONTRADICTION | FREE | FIXED |
| C10-006 | Calendar > Economic calendar grid | "JP Industrial Production forecast 2m ahead 13.6% (prev -1.1%)" and "ES Spanish PPI 19.6% (prev 20.1%)" look implausible and carry no flag. | CHECK | FREE | NOT A FAULT |
| C10-007 | Calendar > Economic calendar grid | The implied cell "±0.39% · med 0.33% · 0.8×" puts a 1-sigma figure beside a median with no word saying so; a reader divides and gets 1.2, not 0.8. | MISLEADING | FREE | FIXED |
| C10-008 | Calendar > Economic calendar grid | Footnote says "One calendar for the whole site: 2026-12-22 to 2027-02-02" while rows run to 28 Apr 2027. | WRONG | FREE | FIXED |
| C10-009 | Calendar > Economic calendar grid | Three different empty marks in the z column: "n/a", "–" and blank. | WORDING | FREE | FIXED |
| C10-010 | Calendar > Economic calendar grid | US Unemployment Claims and Durable Goods are rated LOW; most desks treat claims as medium/high. | CHECK | FREE | NOT A FAULT |
| C10-011 | Calendar > Economic calendar grid | Still "Loading the calendar grid…" 9 seconds after opening the tab (filled by 15 s). | LAYOUT | FREE | FIXED |
| C10-012 | Calendar > Economic calendar grid | The default view is 4,645 px tall (to April), six of eleven columns are blank on upcoming rows and the implied-move column is filled on one row; fold everything after the next 10 trading days. | LAYOUT | FREE | FIXED |
| C10-013 | Calendar > Economic calendar grid | "Description, not a forecast" is stated in the footnote only. | MISSING | FREE | FIXED |
| C10-014 | Calendar > Economic calendar grid | Central-bank rows do not show what is priced (held already). | MISSING | FREE | FIXED |
| C10-015 | Calendar > Grid > Release drill (row click) | US Final GDP history has a hole: "30 Sept 26" sits directly above "27 Mar 25", about 5 prints (18 months) missing ("the store has a hole"); fill from ALFRED/FRED. | BROKEN | FREE | NOT FIXED |
| C10-016 | Calendar > Grid > Release drill (row click) | The mini bar strip above the table has no axis or labels. | LAYOUT | FREE | FIXED |
| C10-017 | Calendar > Grid > Release drill (row click) | Two drills for one release with different content (grid row click, and the day-by-day list's "▸" with an extra 30-minute move table); merge into one. | MOVE | FREE | FIXED |
| C10-018 | Calendar > Event implied moves · the next 7 days | The ratio is "0.8×" for EUR/USD and "0.81×" for USD/JPY: two precisions in one column (the grid rounds both to 0.8×). | WORDING | FREE | FIXED |
| C10-019 | Calendar > Event implied moves · the next 7 days | Nasdaq says "no release history held" in the session column while the next column shows its past-hour history. | CONTRADICTION | FREE | FIXED |
| C10-020 | Calendar > Event implied moves · the next 7 days | "0.8×" reads as cheaper than usual only after a five-line footnote, which then says "a ratio a little above 1 is what a fairly priced day looks like"; no one-line reading per event and no tested/untested mark. | MISLEADING | FREE | FIXED |
| C10-021 | Calendar > Event implied moves · the next 7 days | Sits after a 4,600 px grid; should be directly under today's and tomorrow's rows. | MOVE | FREE | FIXED |
| C10-022 | Calendar > Event implied moves · the next 7 days | No gold or S&P rows (options already pulled) and no break-even straddle in pips/points beside the %. | MISSING | FREE | WISH: More rows in the implied-moves table can wait. |
| C10-023 | Calendar > Drills: Earnings ahead | "No big-company earnings on the schedule this week (or the schedule is not available)": cannot tell an empty week from a failed feed, and shows no next reporting date. | BROKEN | FREE | FIXED |
| C10-024 | Calendar > Drills: Earnings ahead | A whole card for one line; when empty it should collapse into the grid header. | LAYOUT | FREE | FIXED |
| C10-025 | Calendar > Drills: Recent releases | Four of six cards say "no market reaction measured" for the 23 Dec prints while the After-the-print table below has measured moves for them (EUR/USD -0.08%, USD/CAD +0.06% at +30 min). | CONTRADICTION | FREE | FIXED |
| C10-026 | Calendar > Drills: Recent releases | No dates or times on any card. | MISSING | FREE | FIXED |
| C10-027 | Calendar > Drills: Recent releases | Duplicates "After the print > Expectations vs reality" (same releases, a second scoring); merge into one reaction table with date, pips and multiples of normal. | MOVE | FREE | FIXED |
| C10-028 | Calendar > Event replay bar | A thin bar far down the tab, easy to miss; belongs as a button on each central-bank row of the grid. | MOVE | FREE | FIXED |
| C10-029 | Calendar > Live surprises | "GB Official Bank Rate actual 4.00%, cons 4.25%, surprise -0.25pp" says the BoE delivered a surprise cut, while "Expectations vs reality" below labels the same decision "IN LINE"; the "consensus" looks like the previous rate. Take central-bank consensus from the priced path. | CONTRADICTION | FREE | FIXED |
| C10-030 | Calendar > Live surprises | The BoJ row still reads "no actual on the feeds within 30 minutes" eleven days later, with consensus shown as "<1.50%". | BROKEN | FREE | FIXED |
| C10-031 | Calendar > Live surprises | Playbook markets look arbitrary: US Core PCE → "Nikkei", US Retail Sales → "Gold", BoE → "FTSE 100", AU jobs → "Nikkei"; an FX trader expects the home pair first. | MISLEADING | FREE | FIXED |
| C10-032 | Calendar > Live surprises | z is "–" on 9 of 12 rows (every row older than a week) in a table whose subtitle promises "the core surprise z". | MISSING | FREE | FIXED |
| C10-033 | Calendar > Live surprises | "read +58m" and "+95m": the "live" read arrived an hour or more after the print. | STALE | FREE | LABELLED |
| C10-034 | Calendar > Live surprises | "· telegram muted" in the subtitle is an operations note (also on the Expectations table). | WORDING | FREE | FIXED |
| C10-035 | Calendar > Live surprises | The newest row is six days old under the title "Live surprises". | MISLEADING | FREE | FIXED |
| C10-036 | Calendar > Live surprises | Three tables on one tab for "what printed" (the grid's Released filter, this, Expectations vs reality); merge into one with reaction and the home-pair playbook. | MOVE | FREE | FIXED |
| C10-037 | Calendar > After the print: Earnings reported | "No big company has reported ... or the source has no result for it yet": cannot tell empty from failed; show the last five results when the window is empty. | BROKEN | FREE | FIXED |
| C10-038 | Calendar > After the print: Jobs reports | GB average earnings "3.4%" here against the grid's previous "Average Earnings Index 3m/y 3.3%" for the same series' last print. | CONTRADICTION | FREE | FIXED |
| C10-039 | Calendar > After the print: Jobs reports | One of the most useful reads on the tab is hidden in a closed fold at the bottom; it belongs beside the labour data in Macro as well. | MOVE | FREE | FIXED |
| C10-040 | Calendar > After the print: Jobs reports | No same one-score read for CPI and PMI families, and no euro-area or Japan rows. | MISSING | FREE | WISH: A new score for other release families. |
| C10-041 | Calendar > After the print: Expectations vs reality | Same timestamp, two regime words: "17 Dec, 00:30 LIVE AU Unemployment Rate … stressed · watch" and "17 Dec, 00:30 STUDY AU Australia jobs report … normal". | CONTRADICTION | FREE | FIXED |
| C10-042 | Calendar > After the print: Expectations vs reality | "normal · calm" on the 23 Dec rows, though the footnote defines calm < 16 <= normal < 24, so a row cannot be both. | CONTRADICTION | FREE | FIXED |
| C10-043 | Calendar > After the print: Expectations vs reality | The same release appears twice with one set of moves: "US Core PCE" and "US Final GDP" at 23 Dec 13:30 show identical moves; AU appears as a LIVE row and a STUDY row. One row per release. | LAYOUT | FREE | FIXED |
| C10-044 | Calendar > After the print: Expectations vs reality | The CA GDP row shows Gold -0.69% in 30 minutes on an in-line print with no label and no comment. | CHECK | FREE | NOT A FAULT |
| C10-045 | Calendar > After the print: by release family | FOMC, BOE and ECB families show "– of 0" in four columns: the three decision families that matter most have no rates. | MISSING | FREE | LABELLED |
| C10-046 | Calendar > After the print: by release family | Denominators ("81% of 97", "10% of 67") are never explained against n 303. | MISLEADING | FREE | FIXED |
| C10-047 | Calendar > After the print: by release family | Family codes shown raw: CAJOBS, GBJOBS, AUJOBS. | WORDING | FREE | FIXED |
| C10-048 | Calendar > After the print: by release family | The fold title does not hint that a base-rate table is inside; move the family table next to Event implied moves; the cells are long strings of three markets each. | MOVE | FREE | FIXED |
| C10-049 | Calendar > Day-by-day list | The surprise is printed in raw units ("▼ −98000", "+100000") beside figures in K. | WORDING | FREE | FIXED |
| C10-050 | Calendar > Day-by-day list | "the largest 117.08σ" (the April 2020 payrolls print) makes the scale look broken; needs a cap or a note. | MISLEADING | FREE | FIXED |
| C10-051 | Calendar > Day-by-day list | "Monday 4 Jan" is its own fold and "Week of 4 Jan" follows with Wed to Fri: Monday is outside its own week. | LAYOUT | FREE | FIXED |
| C10-052 | Calendar > Day-by-day list | Today's list shows low-tier rows with consensus that the grid hides by default; the two views of "today" look different with no line saying so. | MISLEADING | FREE | FIXED |
| C10-053 | Calendar > Day-by-day list | The subtitle promises "debt auctions and fiscal dates"; one auction is shown in the whole list and no fiscal date. | MISSING | FREE | BUILT already (31 Dec check) |
| C10-054 | Calendar > Day-by-day list | The opened drill stretches its row so the time and impact chip float 400 px from the release name. | LAYOUT | FREE | FIXED |
| C10-055 | Calendar > Day-by-day list | The auction size ("$44bn") is hover-only; no tail or bid-cover of the last auction of that tenor on the row. | MISSING | FREE | WISH: The size is in the hover; the last auction's result is on Rates. |
| C10-056 | News > The wire | Arrows that do not follow from the headline: "Dollar stands strong as strikes on Cuba lift safe-haven demand, yen lingers" tagged JPY ↑; "Mexican Peso weakens ..." tagged GOLD ↑ OIL ↑ EQUITIES ↓ with no USD or peso tag; a routine BoJ statistics release tagged JPY ↑; "US advanced good trade balance -162.7B vs -147.2B" (a wider deficit) tagged USD ↑; "Guyana closes in on Venezuela's oil output" tagged USD ↑ with EURUSD ↓. | WRONG | FREE | FIXED |
| C10-057 | News > The wire | Green and red arrow chips look like signals beside a "ARROWS: CONTEXT ONLY" chip and a track record showing they match the move 35% of the time, the same as chance; replace with the measured move since the headline (owner's yes needed to fold the arrows). | MISLEADING | FREE | LABELLED |
| C10-058 | News > The wire | "Only headlines on today's book" returns "0 headlines" although the book is short Silver and the wire holds 51 gold and metals headlines; no line explains the empty result (match by asset class). | BROKEN | FREE | FIXED |
| C10-059 | News > The wire | A machine-sounding chip: "USD READ DROPPED: NOT IN THE HEADLINE". | WORDING | FREE | FIXED |
| C10-060 | News > The wire | "Saved searches: sign in first" is shown to the signed-in owner (may be an artefact of the review harness; not judged). | CHECK | FREE | LABELLED |
| C10-061 | News > The wire | Each headline carries up to nine chips and the default list is 5,000 px; lead with one card per story group and fold single headlines. | LAYOUT | FREE | FIXED |
| C10-062 | News > The wire | The top-stories box duplicates the header ticker. | MOVE | FREE | FIXED |
| C10-063 | News > The wire | No central-bank speaker filter. | MISSING | FREE | FIXED |
| C10-064 | News > Saved searches | Empty ("None saved yet"); no default searches shipped (central banks, the book's markets, geopolitics). | MISSING | FREE | FIXED |
| C10-065 | News > Track record (modal) | Its one-line verdict (arrows matched the move 35% of the time, the same as chance) is behind a button; it belongs on the News tab beside the arrows. | MOVE | FREE | FIXED |
| C10-066 | News > Telegram feeds (modal) | A settings control ("18 of 33 feeds on") on a news page, next to "Share channel"; move both to the menu. | MOVE | FREE | LABELLED |
| C10-067 | Helix Live (off air) | One level named two ways two minutes apart: "09:54 Dollar / Loonie moves above support at 1.43556" after "09:52 ... closing in on resistance at 1.43556"; likewise Kiwi / Dollar at 0.53810. After the cross the old name is kept, so the sentence reads as nonsense. | WRONG | FREE | FIXED |
| C10-068 | Helix Live (off air) | Off air the stage is a 650 px empty box and the event list, the only content, is folded at the bottom. | LAYOUT | FREE | FIXED |
| C10-069 | Helix Live (off air) | The alert column is dimmed to near-unreadable. | LAYOUT | FREE | FIXED |
| C10-070 | Helix Live (off air) | Timeline bubbles for the current hours overlap so "29", "17", "9", "9" cannot be read. | LAYOUT | FREE | FIXED |
| C10-071 | Helix Live (off air) | "Everything today (82)" shows about 20 lines in a fixed box. | LAYOUT | FREE | FIXED |
| C10-072 | Record > Calls > Today's book | "1 of 51 markets carry a call" does not say why 50 carry none (below the 0.35 score, or blocked by a rule) or list the three nearest to a call. | MISSING | FREE | FIXED |
| C10-073 | Record > Calls > The strongest calls: Silver card | Commentary written 06:52 says "today's session range is well below normal" while the next card shows "RANGE USED 80%" at 10:17; the sentence is still on screen and now wrong. | CONTRADICTION | FREE | FIXED |
| C10-074 | Record > Calls > The strongest calls: Silver card | The section title says "the bias system's six strongest calls"; one is shown. | WORDING | FREE | FIXED |
| C10-075 | Record > Calls > The strongest calls: Silver card | The third layer is printed to three decimals ("−0.012"), the others to two. | WORDING | FREE | FIXED |
| C10-076 | Record > Calls > The strongest calls: Silver card | The sparkline has no axis, unit, date or price. | LAYOUT | FREE | FIXED |
| C10-077 | Record > Calls > The strongest calls: Silver card | No live price, no 43.70 level and no distance to it on the card. | MISSING | FREE | FIXED |
| C10-078 | Record > Calls > Bigger-day signals | "Dispersion 36.1, higher than 87% of the last six years" reads as very high yet the row is OFF; thresholds are not shown beside readings. | MISLEADING | FREE | FIXED |
| C10-079 | Record > Calls > Bigger-day signals | Does not show what "on" has meant in numbers (how much wider). | MISSING | FREE | WISH: Needs the size of the effect carried in the payload. |
| C10-080 | Record > Calls > Bigger-day signals | About size, so it also belongs beside the range forecast on Today. | MOVE | FREE | BUILT already (31 Dec check) |
| C10-081 | Record > Calls > The desk's world bar and experimental note | "USD strongest; EUR, CHF and AUD tie as weakest" does not agree with the "desk rank" on Book & history, which puts EUR second. | CONTRADICTION | FREE | FIXED |
| C10-082 | Record > Calls > The desk's world bar and experimental note | The "EXPERIMENTAL, UNPROVEN" note appears above the data strip, away from the calls it qualifies. | LAYOUT | FREE | FIXED |
| C10-083 | Record > Calls > The calls against the tape | "NEXT HIGH-IMPACT RELEASE: none in 48h" at 10:17 Tuesday while the FOMC Minutes (HIGH) are at Wed 19:00, 33 hours away (Helix Live and the Calendar both show it). | WRONG | FREE | FIXED |
| C10-084 | Record > Calls > The calls against the tape | "median exceeded on 52% of 1,959 market-days (target 50%)" here, against Analytics > Vol forecast where all ten markets sit below 50% (USDJPY 21%, SPX500 22%): "calibrated" on one tab, "runs wide" on the next; say which forecast line each figure uses, with one name per line. | CONTRADICTION | FREE | LABELLED |
| C10-085 | Record > Calls > Day against the call | A whole card for one chip that repeats the tape card; merge as a warning mark on the row. | MOVE | FREE | FIXED |
| C10-086 | Record > Calls > Book intelligence | "LARGEST NET CURRENCY long USD 1" beside "none of the calls is on a currency" reads as a contradiction (explained only in small print). | MISLEADING | FREE | FIXED |
| C10-087 | Record > Calls > Book intelligence | "1 units across 1 call" (grammar slip from the template). | WORDING | FREE | FIXED |
| C10-088 | Record > Calls > Book intelligence | Five tiles then three bullets saying the same thing; duplicates Analytics > Factor risk and scenarios and "What the calls add up to"; collapse the book-risk cards to one line under three calls. | MOVE | FREE | FIXED |
| C10-089 | Record > Calls > What the calls add up to | Duplicate of Book intelligence and of Book & history > "The site's calls by currency > Net"; merge. | MOVE | FREE | FIXED |
| C10-090 | Record > Calls > The desk's record | The record shown is for the desk run's own paper book, which is no longer displayed; the calls that are displayed (the bias system) have no record under a tab named "Record". | MISLEADING | FREE | FIXED |
| C10-091 | Record > Calls > The desk's record | No forward record for the bias system's published calls (each call from the day it appeared to its exit, in u, against a placebo): the single most valuable addition in the slice. | MISSING | FREE | WISH: The record is running and needs mornings to build up; the placebo part is new work. |
| C10-092 | Record > Calls > The desk's record | Duplicates Analytics > The desk's record (same title, same book); keep the Analytics chart and link from Calls. | MOVE | FREE | FIXED |
| C10-093 | Record > Calls > This week (the weekly strategist) | "No week view for this week (2026-W53), and no earlier one is stored": the Sunday write failed; keep the last good view and show it dated. | BROKEN | FREE | NOT FIXED |
| C10-094 | Record > Calls > This week (the weekly strategist) | Operator language on screen: "The reason is not on the page: the server keeps a failed write's reason only until its next restart."; log the reason to storage. | WORDING | FREE | FIXED |
| C10-095 | Record > Calls > This week (the weekly strategist) | Data status did not list the failure at 09:20 and did at 13:58, so the fault was two days old before the status page showed it. | BROKEN | FREE | FIXED |
| C10-096 | Record > Calls > What could go wrong with the calls | Sits at the bottom; should be directly under the Silver card. | MOVE | FREE | FIXED |
| C10-097 | Record > Calls > What could go wrong with the calls | Does not list the event risk (FOMC minutes in 33 h) or the tape state (+0.91u against). | MISSING | FREE | FIXED |
| C10-098 | Record > Book & history > The site's calls by currency | A 550 px solid green rectangle joining two labels to say "short Silver counts as +1 dollar"; the picture scales to fill the card whatever the book size. Cap by number of calls. | LAYOUT | FREE | FIXED |
| C10-099 | Record > Book & history > The site's calls by currency | Third panel saying "short Silver = +1 dollar"; merge with "What the calls add up to". | MOVE | FREE | FIXED |
| C10-100 | Record > Book & history > Ranking vs realised | EUR has bias −1 and "desk rank 2", above four currencies with bias 0, while Calls says "EUR, CHF and AUD tie as weakest"; a bearish currency is ranked second strongest and the Spearman (-0.33) is computed on that order. Rank ties as ties. | WRONG | FREE | FIXED |
| C10-101 | Record > Book & history > Ranking vs realised | Eight rows in a card 1,177 px tall: 840 px of empty space (stretched to match its neighbour). | LAYOUT | FREE | FIXED |
| C10-102 | Record > Book & history > History (ranking) | The "58%" top/bottom hit-rate tile ("35 of 60") sits beside "no skill shown" with no interval or "within chance" note. | MISLEADING | FREE | FIXED |
| C10-103 | Record > Book & history > History (ranking) | Rolling 5-day −0.37: the last five days are all negative, which the verdict line does not mention. | MISSING | FREE | FIXED |
| C10-104 | Record > Book & history > History (ranking) | Day count (30) differs from Calls (34) and the reason is given only on Analytics. | MISSING | FREE | FIXED |
| C10-105 | Record > Book & history > Growth and inflation: monthly momentum | The big label is "Reflation" while the growth score is "+0.00 … a coin-toss"; the label overstates. | MISLEADING | FREE | FIXED |
| C10-106 | Record > Book & history > Growth and inflation: monthly momentum | "This is not the site's regime word": the site shows two regime words by design. | CONTRADICTION | FREE | LABELLED |
| C10-107 | Record > Book & history > Growth and inflation: monthly momentum | Axes have direction labels and no scale; two paragraphs of caveats under the chart. | LAYOUT | FREE | FIXED |
| C10-108 | Record > Book & history > Growth and inflation: monthly momentum | Macro context on the wrong tab; move to Macro > Economy beside the regime word it is compared with. | MOVE | FREE | WISH: Still at desk-terminal.html:2617, with a note pointing to Economy. |
| C10-109 | Record > Book & history > Data surprises | All eight values are within ±0.21 and no scale or "what is large" mark tells the reader nothing stands out; not sorted; dots not linked to releases. | MISSING | FREE | FIXED |
| C10-110 | Record > Book & history > Data surprises | No tested/untested mark at all. | MISSING | FREE | FIXED |
| C10-111 | Record > Book & history > Data surprises | 270 px of empty card below it; dots overlap; no y scale. | LAYOUT | FREE | FIXED |
| C10-112 | Record > Book & history > Data surprises | Wrong tab (macro) and duplicates the Calendar's surprise information; move beside the Calendar's "what printed" table or to Macro. | MOVE | FREE | BUILT already (31 Dec check) |
| C10-113 | Record > Book & history > Seasonality | On the 29th the December column is outlined as "this month" with two sessions left; January is what matters now (outline next month in the last week). | MISLEADING | FREE | FIXED |
| C10-114 | Record > Book & history > Seasonality | Market behaviour, not the desk's record; move to Analytics > Market behaviour. | MOVE | FREE | FIXED |
| C10-115 | Record > Book & history > Seasonality | No turn-of-year or month-end windows. | MISSING | FREE | WISH: New seasonal windows need a test. |
| C10-116 | Record > Analytics > Section pills | "Market behaviour" holds the bias history and the book's factor risk, which are about the desk, not the market. | MOVE | FREE | FIXED |
| C10-117 | Record > Analytics > The desk's bias over time | No numbers and no scale for "by strength"; today's column is not obviously present. | MISSING | FREE | FIXED |
| C10-118 | Record > Analytics > The desk's bias over time | Belongs under "The desk's record" pill beside the ranking history. | MOVE | FREE | FIXED |
| C10-119 | Record > Analytics > The desk's bias over time | No overlay of each currency's realised move to judge persistence against outcome. | MISSING | FREE | WISH: A new overlay on a record chart. |
| C10-120 | Record > Analytics > Correlation web | "not enough history (1 live cards with data, 68 common days)": the reason is wrong (68 days is enough; one call has nothing to correlate with) and "1 live cards" is a grammar slip. | WRONG | FREE | FIXED |
| C10-121 | Record > Analytics > Correlation web | An empty 288 px card; fold when the book has fewer than two calls. | LAYOUT | FREE | FIXED |
| C10-122 | Record > Analytics > Vol forecast against what happened | Every one of the ten markets is below the 50% target for days above the p50 line (EURUSD 43%, GBPUSD 49%, USDJPY 21%, AUDUSD 40%, USDCAD 38%, GOLD 41%, NQ 37%, SPX500 22%, WTI 37%, BTCUSD 46%; 63 days): the forecast lines have run too wide, against "52% (target 50%)" on Calls. | CONTRADICTION | FREE | LABELLED |
| C10-123 | Record > Analytics > Vol forecast against what happened | "0.9×" (NQ) against "0.96×" elsewhere: one decimal dropped. | WORDING | FREE | FIXED |
| C10-124 | Record > Analytics > Vol forecast against what happened | Not marked tested/untested, and "a few weeks of days is not enough to call it either way" understates 63 days at 21%. | MISLEADING | FREE | FIXED |
| C10-125 | Record > Analytics > Vol forecast against what happened | A calibration record of a tool: belongs under "The desk's record" and beside the forecast lines on the market page. | MOVE | FREE | FIXED |
| C10-126 | Record > Analytics > Vol forecast against what happened | No ten-market summary table above the chart, and no same check for p90. | MISSING | FREE | WISH: A record table, not morning reading. |
| C10-127 | Record > Analytics > Release reactions | "No high-impact release with a history in the next 36 hours" while the FOMC Minutes (HIGH, with history on the Calendar) are 33 hours away: the window is computed at the morning write, not at view time. | WRONG | FREE | FIXED |
| C10-128 | Record > Analytics > Release reactions | Duplicate of the Calendar's event implied moves and reaction tables; merge there. | MOVE | FREE | FIXED |
| C10-129 | Record > Analytics > Factor exposure | The shares sum to 26%; the other 74% (Silver's own risk) is not shown or named. | MISSING | FREE | FIXED |
| C10-130 | Record > Analytics > Factor exposure | Units ("card-σ for a one-σ factor move") are the site's own and defined only in the section header. | WORDING | FREE | FIXED |
| C10-131 | Record > Analytics > Factor exposure | About the desk's book: belongs with the record, or on Calls beside Book intelligence. | MOVE | FREE | FIXED |
| C10-132 | Record > Analytics > Who carries the risk | A 313 px card for one bar ("SILVER 100%"); fold under three calls. | LAYOUT | FREE | FIXED |
| C10-133 | Record > Analytics > Standard scenarios | "Hurts most" is blank on every gaining row, so the column is mostly empty. | LAYOUT | FREE | FIXED |
| C10-134 | Record > Analytics > Standard scenarios | "Hypothetical" is said on the map, not on this card. | MISSING | FREE | FIXED |
| C10-135 | Record > Analytics > Standard scenarios | First paint came out blank after a redraw (retaken). | BROKEN | FREE | NOT A FAULT |
| C10-136 | Record > Analytics > Standard scenarios | The Scenario map below repeats all 13 rows with the same numbers; merge (keep the map). | MOVE | FREE | FIXED |
| C10-137 | Record > Analytics > Build a scenario | No slider shows its range; 340 px of empty card below the controls. | LAYOUT | FREE | FIXED |
| C10-138 | Record > Analytics > Build a scenario | No silver or metals slider though the whole book is Silver. | MISSING | FREE | WISH: One more slider in a scenario tool. |
| C10-139 | Record > Analytics > Scenario map | Same numbers as Standard scenarios to three decimals here and two there ("+0.848%" against "+0.85%"); COVID "+11" here and "+11.01" there. | CONTRADICTION | FREE | FIXED |
| C10-140 | Record > Analytics > Scenario map | "13 rows × 1 cards" (grammar); a map with one column is a list. | WORDING | FREE | FIXED |
| C10-141 | Record > Analytics > The desk's record (track) | The Days card's hover lists "2026-11-03: -0.54 u (not counted)", which would make 35 scored and 34 counted, against "34 scored days (34 counted)" here. | CONTRADICTION | FREE | FIXED |
| C10-142 | Record > Analytics > The desk's record (track) | No x-axis dates; the end values of the three lines are not printed. | LAYOUT | FREE | FIXED |
| C10-143 | Record > Analytics > Which layer earned it | Labels are levels while bars draw changes: "Currency +0.09" sits on a tall red bar and "Head −0.01" on a tall green bar. | MISLEADING | FREE | FIXED |
| C10-144 | Record > Analytics > Which layer earned it | One day (28 Dec) only; the 34-day average per stage, the useful figure, is absent. | MISSING | FREE | FIXED |
| C10-145 | Record > Analytics > The desk's days | Dates and scores are hover-only; no week dates on the grid; it uses 180 px of a 1,348 px-wide card. | LAYOUT | FREE | FIXED |
| C10-146 | Record > Analytics > Analyst scorecard | Code names printed beside each analyst: options_oi, credit_funding, levels_structure, global_market, macro_economy, evidence_memory, rates_cb, yields_curve, events_news, vol_iv, cot_positioning. | WORDING | FREE | FIXED |
| C10-147 | Record > Analytics > Analyst scorecard | "−0.00" for CB. | WORDING | FREE | FIXED |
| C10-148 | Record > Analytics > Analyst scorecard | "100% /2" and "100% /1" are coloured green as if meaningful; grey out percentages on fewer than 20 calls. | MISLEADING | FREE | FIXED |
| C10-149 | Record > Analytics > Analyst scorecard | The rolling-edge sparklines have no scale. | LAYOUT | FREE | FIXED |
| C10-150 | Record > Replay > Head and controls | The release list repeats one moment under two or three names ("2026-12-17 12:00 · GB Official Bank Rate" and "· GB BoE rate decision"; three rows for 23 Dec 13:30). | LAYOUT | FREE | FIXED |
| C10-151 | Record > Replay > Head and controls | The three groups in the notable-day dropdown have no group headings. | LAYOUT | FREE | NOT A FAULT |
| C10-152 | Record > Replay > Head and controls | Only 12 of 51 markets are offered: no Silver (today's one call), WTI, Bitcoin or crosses, though prices are held. | MISSING | FREE | WISH: More markets in the replay tool. |
| C10-153 | Record > Replay > Head and controls | A practice tool filed under Record; give it its own place or put it under Markets. | MOVE | FREE | WISH: A move of a practice tool. |
| C10-154 | Record > Replay > Chart and narration | The scrub strip under the chart draws the whole day's price path, including the part after the cursor: in a tool built to hide the future, the rest of the day is visible. | WRONG | FREE | FIXED |
| C10-155 | Record > Replay > Chart and narration | "NZD (+1.7σ)" in the narration and "NZD +1.7×" on the strength card: one number, two units. | CONTRADICTION | FREE | FIXED |
| C10-156 | Record > Replay > Chart and narration | Three line labels overlap in one stack at the top right (Fcst high median, Gamma flip, Put wall 1.07140) and only one line is drawn near them. | LAYOUT | FREE | FIXED |
| C10-157 | Record > Replay > Chart and narration | No "blind day" switch hiding the date (as OI Replay has) and no releases marked on the time axis. | MISSING | FREE | WISH: A replay-tool extra. |
| C10-158 | Record > Replay > The desk's book then | EUR −1 and USD +1 with "EUR/USD FLAT" and no line connecting them (the lean was below the 0.35 score). | MISLEADING | FREE | FIXED |
| C10-159 | Record > Replay > The desk's book then | The chip "MIXED" is unexplained. | WORDING | FREE | FIXED |
| C10-160 | Record > Replay > The desk's book then | London and UTC times in one sentence ("saved 13:57 London; the book itself is from 2026-12-23 08:13 UTC"). | WORDING | FREE | FIXED |
| C10-161 | Record > Replay > Levels known now | Three call walls, three put walls and two flips for one market, none tagged with its expiry, so no row can be matched to the Options tab or to Helix Live's "large put strike (10-day expiry)". | MISSING | FREE | LABELLED |
| C10-162 | Record > Replay > Levels known now | A call wall 1,797 pips away and max pain 497 pips away are not levels for a day replay; fold rows more than 2% from price. | MISLEADING | FREE | FIXED |
| C10-163 | Record > Replay > Levels known now | "GEX flip 1.10688" and "Gamma flip 1.07380" are two names for the same kind of line. | WORDING | FREE | FIXED |
| C10-164 | Record > Replay > Levels known now | A narrow 330 px column where each row's source line wraps to three lines and the same source sentence is repeated eight times. | LAYOUT | FREE | FIXED |
| C10-165 | Record > Replay > Touches so far | Does not say what happened after each touch (move in the next 30 minutes). | MISSING | FREE | WISH: A replay-tool extra. |
| C10-166 | More > Media | Behind the owner login; not reviewable and not opened. | CHECK | - | NOTE: about what the review covered, not a fault |
| C10-167 | More > Workspace > Bar, layouts and the frame | "has not been drawn yet. LOAD IT · visits macro tab once and comes back" on 3 of 5 panels in Rates and 3 of 5 in Event day: a built-in screen opens more than half empty; draw every panel on open. | BROKEN | FREE | FIXED |
| C10-168 | More > Workspace > Bar, layouts and the frame | Panels are cut off at the frame with no scroll cue: the Fed path ends at "WHERE THE 2Y'S MOVE CAME FROM", FOMC at "SCHEDULE", the central-bank table through the SNB row, Market regime mid-sentence, the vol clock through its first row of dials, Risk warnings shows one of two bullets. | LAYOUT | FREE | FIXED |
| C10-169 | More > Workspace > Bar, layouts and the frame | Every panel carries two titles that differ ("TODAY'S HEADLINE" over "TODAY'S BOOK"; "RISK STATE" over "DAILY STRESS FLAGS …"). | WORDING | FREE | FIXED |
| C10-170 | More > Workspace > Bar, layouts and the frame | Morning leaves a 230 px hole under the headline card and 300 px under the strength card. | LAYOUT | FREE | FIXED |
| C10-171 | More > Workspace > Bar, layouts and the frame | The "Add a panel" list has a duplicate ("Rates overnight" twice) and a code-like entry ("Carry board "side" column"). | WORDING | FREE | FIXED |
| C10-172 | More > Workspace > Bar, layouts and the frame | "Saved layouts need a signed-in session (this one has none)": saving not available in the review session (harness login stub; not judged). | CHECK | FREE | NOTE: about what the review covered, not a fault |
| C10-173 | More > Workspace > Bar, layouts and the frame | Filed under "More"; if the owner's morning starts here it belongs in the Today group. | MOVE | FREE | WISH: A menu move that can wait. |
| C10-174 | More > Workspace > Bar, layouts and the frame | No built-in "Trade plan" screen for one market (price, lines, range used, calibration, next release with implied move, option levels by expiry, the call and what would change it). | MISSING | FREE | NOT NEEDED: Owner decision 30 Dec: not a signal system, so no built-in trade-plan screen. |
| C10-175 | More > Workspace > Morning: Risk state (Daily stress flags) | "All 5 flags read are off: VIX elevated … VIX curve backwardated … Credit widening fast" lists the flag names as statements; a quick reader takes away the opposite of the truth. | MISLEADING | FREE | FIXED |
| C10-176 | More > Workspace > Morning: Risk state (Daily stress flags) | "VIX/VIX3M 0.85" here; Calls gives "VIX 15.4 against 3-month 18.3", which divides to 0.84. | CONTRADICTION | FREE | NOT A FAULT |
| C10-177 | More > Workspace > Morning: Risk state (Daily stress flags) | "Closes as of 2026-12-24 to 2026-12-28": flags are read from different days (the credit light is 3 sessions behind per Data status) and the card does not say which flag is on which day. | STALE | FREE | FIXED |
| C10-178 | More > Workspace > Morning: Risk state (Daily stress flags) | Three risk words in the slice: "CALM" here, "risk-on" on Book intelligence and the header chip, "RISK-ON … the desk's own word (commentary), not the site's risk word" on Market regime. | CONTRADICTION | FREE | LABELLED |
| C10-179 | More > Workspace > Morning: Risk state (Daily stress flags) | "retired: source ended 11 Mar 2025 (EVZ, the euro vol light)": one of six lights cannot be read ("0/5 flags on (1 of 6 could not be read)"). | BROKEN | FREE | LABELLED |
| C10-180 | More > Workspace > Morning: Risk state (Daily stress flags) | A paragraph where five small lights would do. | LAYOUT | FREE | FIXED |
| C10-181 | More > Workspace > Morning: Currency strength line | Three "strongest" answers at the same hour: "strongest GBP +1.6× · no clear laggard" here (price, today); "USD strongest; EUR, CHF and AUD tie as weakest" on the Calls bar (desk bias, not labelled); EUR +2.8 and NZD −2.8 over 4H in the panel beside it. Name the window in the line and label the Calls bar "desk bias". | CONTRADICTION | FREE | FIXED |
| C10-182 | More > Workspace > Morning: Analyst read vs price read | "No currency where the price read disagrees with the dawn read" while EUR (bias −1) has 4H strength +2.8, the strongest on the board. | MISLEADING | FREE | LABELLED |
| C10-183 | More > Workspace > Morning: Releases ahead | The subtitle promises "size from the release study" and no size is shown (show the Calendar's implied move on the row). | MISSING | FREE | LABELLED |
| C10-184 | More > Workspace > Morning: Releases ahead | Correctly shows FOMC Minutes Wed 19:00 and so contradicts Calls > tape "none in 48h" and Analytics > Release reactions "No high-impact release ... in the next 36 hours". | CONTRADICTION | FREE | FIXED |
| C10-185 | More > Workspace > Rates: The Fed path against the yields | The lower half is cut off by the frame, and the first point of the path (Dec 29) has no label. | LAYOUT | FREE | FIXED |
| C10-186 | More > Workspace > Rates: Policy-rate differential | The panel is a closed fold inside a 380 px empty frame; open the fold by default in a workspace frame. | LAYOUT | FREE | FIXED |
| C10-187 | More > Workspace > Event day: FOMC day, the two windows | "19:00 London" sits on the "14:00" tick: labels are London and the axis under them is New York in one small picture; use one clock. | MISLEADING | FREE | FIXED |
| C10-188 | More > Workspace > Event day: Implied vol against the forecast (vol clock) | Three verdicts on USDJPY's lines: "USDJPY at 1.30× (lines likely too tight)" here; Analytics shows realised above the p50 on 21% of days, 0.75× (too wide); the Calendar says options price USD/JPY at 0.81× the typical move. None names the others. | CONTRADICTION | FREE | LABELLED |
| C10-189 | More > Workspace > Event day: Implied vol against the forecast (vol clock) | "CONTINUE" and "EXHAUST" chips read as direction calls on a panel that says "size, never direction". | MISLEADING | FREE | FIXED |
| C10-190 | More > Workspace > Event day: Implied vol against the forecast (vol clock) | The dials are cut off by the frame. | LAYOUT | FREE | FIXED |
| C10-191 | More > Workspace > Morning walk: What moved and why | "15.9 h into the session" at about 14:00 London implies a session that began at 22:00; nothing says so. | MISLEADING | FREE | FIXED |
| C10-192 | More > Workspace > Morning walk: What moved and why | "47 markets" here against "51 markets" on Today's book. | CONTRADICTION | FREE | FIXED |
| C10-193 | More > Workspace > Morning walk: What moved and why | EUR/NOK's move is tied to a headline (08:48) printed four hours before "the biggest part" of the move (12:45–13:45). | MISLEADING | FREE | FIXED |
| C10-194 | More > Workspace > Morning walk: What moved and why | Leads with EUR/NOK and GBP/CAD; majors should lead when their z is close to the leaders. | LAYOUT | FREE | LATER: does not change the morning read |
| C10-195 | More > Workspace > Morning walk: Rates and central banks, one row per bank | BoE: rate 4% after a cut on 17 Dec, yet "54% chance of a 25bp hike" and +62bp over 12 months from a pricing source that "has published nothing since 2026-12-17"; the row shows no age. | STALE | FREE | FIXED |
| C10-196 | More > Workspace > Morning walk: Rates and central banks, one row per bank | RBA: last statement "HAWKISH" with cuts priced (−46bp); the two columns disagree and nothing remarks on it. | MISLEADING | FREE | FIXED |
| C10-197 | More > Workspace > Morning walk: The day's shape | "no day forecast for 2026-12-29. None has been written on any day so far.": a panel that has never worked sits on the guided Morning walk; take it out until it writes once (owner's yes needed) and list it on Data status. | BROKEN | FREE | FIXED (seen 31 Dec) |
| C10-198 | More > Workspace > Morning walk: The day's shape | Operator language: "The reason is not on the page: the server keeps the last attempt's outcome only until its next restart." | WORDING | FREE | FIXED |
| C10-199 | More > Workspace > Morning walk: Market regime | The card tells the reader there are two risk words on the site, and refers to "the Regime tile above" which does not exist in a workspace frame; the card is clipped. | WORDING | FREE | FIXED |
| C10-200 | More > Info map > Head, counts and "Stale, blocked or doubtful" | Chips "RETIRED · Risk state" and "RETIRED · Vol forecast family" retire a whole live family when one input ended (EVZ; the CVOL export); rename "one input retired". | MISLEADING | FREE | FIXED |
| C10-201 | More > Info map > Head, counts and "Stale, blocked or doubtful" | "reviewed 2026-11-17": six weeks ago, while 22 families were added since 13 Nov. | STALE | FREE | LABELLED |
| C10-202 | More > Info map > Head, counts and "Stale, blocked or doubtful" | Internal text shown: "scripts/rates_line/run_cb_expectations.bat, to be scheduled at 07:30 and 17:30, see plans/LAPTOP_TASKS.md", "/api/cvol", "refresh_options_skew.py". | WORDING | FREE | FIXED |
| C10-203 | More > Info map > Head, counts and "Stale, blocked or doubtful" | Five of the ten flagged families are "laptop-dependent" (central-bank pricing, Fed path, basis, OI, options skew) and the page gives no live answer to "is the laptop up now" (show the last successful run). | MISSING | FREE | FIXED |
| C10-204 | More > Info map > Head, counts and "Stale, blocked or doubtful" | The ten-row list overlaps Data status; link each flagged row to its Data status row. | MOVE | FREE | LABELLED |
| C10-205 | More > Info map > Family list | VIX complex row: chips read "VIX-BETA-CHANGE: UNDERPOWERED" and "VVIX-RATIO-RANGE: UNDERPOWERED" and the sentence beside them reads "vix-beta-change, vvix-ratio-range VALIDATED". | CONTRADICTION | FREE | FIXED |
| C10-206 | More > Info map > Family list | Economic calendar row: "EVENT-IMPACT-MAP: VALIDATED" chip beside "(unverified by code audit)", while the Calendar's own drill says the same book "should read CONTEXT". | CONTRADICTION | FREE | FIXED |
| C10-207 | More > Info map > Family list | Commit ids and file paths in the text ("(30d88142)", "js/terminal/ecoGridCore.js", "KV event_windows_v1"). | WORDING | FREE | FIXED |
| C10-208 | More > Info map > Family list | "Range-line coverage by state" (Macro, 60 sessions) is a third place that scores the range lines, beside Calls (39 days, pooled) and Analytics (63 days, per market). | CONTRADICTION | FREE | LABELLED |
| C10-209 | More > Info map > Family list | The valuable "Tested" line is the last line of a closed fold; no trader's view (family, verdict chips, "use for size / context / do not use", link to the panel). | MISSING | FREE | FIXED |
| C10-210 | More > Info map > Preview switches, build version and CI | The CI line is empty (the block has height 0) under a title that promises "build version and CI". | BROKEN | FREE | FIXED |
| C10-211 | More > Info map > Preview switches, build version and CI | File names and route names in descriptions ("plans/MULTIVERSE_ENGINE.md", "/api/oi-replay"). | WORDING | FREE | FIXED |
| C10-212 | More > Info map > Preview switches, build version and CI | A 4,500 px list of long paragraphs; group by tab and show name, one line and switch. | LAYOUT | FREE | FIXED |
| C10-213 | More > Info map > Preview switches, build version and CI | A settings list inside the Info map; move to the Access page or the menu. | MOVE | FREE | NOT FIXED |
| C10-214 | More > Data status > Head | The head count does not reconcile: 245 timed feeds less 131 on time leaves 114, the four tiles show 38, and with the folded buckets the page lists 86; 28 feeds are neither on time nor listed, or the counts use different bases. | WRONG | FREE | FIXED |
| C10-215 | More > Data status > Head | No tile or row says which trading panels are affected ("what this touches"). | MISSING | FREE | FIXED |
| C10-216 | More > Data status > Head | No one-line version on Today. | MISSING | FREE | BUILT already (31 Dec check) |
| C10-217 | More > Data status > Ended at the source | "The trade score still reads -1 from an engine level dated 2026-10-01" although the NZD trade series ended in 2019: a dead input feeds a live score (show "no data"). | WRONG | FREE | LABELLED |
| C10-218 | More > Data status > Ended at the source | The second row's sentence is cut off ("(pull removed 20)"). | WORDING | FREE | FIXED |
| C10-219 | More > Data status > Ended at the source | Code name "rates-read: NZD" twice. | WORDING | FREE | FIXED |
| C10-220 | More > Data status > Ended at the source | No New Zealand 2-year (debt office data) or trade series (Stats NZ), both free official files. | MISSING | FREE | NOT NEEDED: Owner decision 6 Dec: no New Zealand 2-year pull. |
| C10-221 | More > Data status > Ours to fix | The BoE row shows "6 trading days old" and its hover says "13 sessions behind". | CONTRADICTION | FREE | FIXED |
| C10-222 | More > Data status > Ours to fix | The same BoE source dated 2026-12-17 is in this bucket ("check the job") and in "Waiting on the publisher" as "cb-pricing: GBP … Nothing to fix here": one feed, two opposite instructions. | CONTRADICTION | FREE | FIXED |
| C10-223 | More > Data status > Ours to fix | Today's OI download failed ("exit 1 ... its own verdict: NOT OK - capture fell short"), so today's option levels on Helix Live and the Options tab may rest on a short capture, and no trading panel says so. | BROKEN | FREE | NOT FIXED |
| C10-224 | More > Data status > Ours to fix | Laptop jobs failing: Helix Podcast Diary (exit 1, 23 Dec), Helix Podcast How It Works (exit 1, 22 Dec), MacroFX futures bars (28 Dec). | BROKEN | FREE | NOT FIXED |
| C10-225 | More > Data status > Ours to fix | "exit 267014 (0x41306)" is a raw Windows scheduler code; no plain words or "what to do" line per row; code name "laptop-jobs". | WORDING | FREE | FIXED |
| C10-226 | More > Data status > Waiting on the publisher | Each row gives two ages for one print ("19 trading days old" and "21 against a limit of 2"). | WORDING | FREE | FIXED |
| C10-227 | More > Data status > Waiting on the publisher | The Swiss 2-year is a month old (30 Nov) and the UK 2-year is from 17 Dec, so every CHF and GBP 2-year gap shown elsewhere is 19 and 6 trading days stale; a market-based 2-year fallback is needed (free if an end-of-day source is found; otherwise a few pounds a month of IBKR bond or futures data). | STALE | FREE | LATER: does not change the morning read |
| C10-228 | More > Data status > Waiting on the publisher | Publisher codes shown: "rendoeid", "F2 FCMYGBAG2D", "BD.CDN.2YR.DQ.YLD", "YC SR_2Y". | WORDING | FREE | FIXED |
| C10-229 | More > Data status > Late, usually a holiday | Rows 61, 58 and 46 days old (JPY Household Confidence, AUD Retail Sales, EUR Flash GDP) and two "3.0 months behind" sit under "Late, usually a holiday … It normally catches up on its own"; split "over 20 sessions late" into its own bucket. | MISLEADING | FREE | FIXED |
| C10-230 | More > Data status > Late, usually a holiday | "econ-levels: GBP.unemployment 3.0 months behind" while the Calendar holds the UK unemployment print of 15 Dec (4.7%): two stores for one series, one three months stale. | STALE | FREE | NOT A FAULT |
| C10-231 | More > Data status > Late, usually a holiday | "risk-state: credit 3 sessions behind": the credit light of the risk read is on a 3-session-old value and the Risk state card does not say so. | STALE | FREE | LABELLED |
| C10-232 | More > Data status > Late, usually a holiday | OI shadow is 11 trading days old on a 3-day cadence; surprise-z for AUD, CHF, NZD is 8 to 10 sessions behind. | STALE | FREE | LABELLED |
| C10-233 | More > Data status > Late, usually a holiday | Code names: econ-levels, macro-series, risk-state, surprise-z, "KV oi_shadow_v1", "KV index_book_ibkr_ndx_v1". | WORDING | FREE | FIXED |
| C10-234 | More > Data status > Other warnings from the core | "oi: GBP/USD · the front expiry holds 36141 puts against 1175 calls" is a trading fact sitting in a data-quality list, while Helix Live quoted "max pain (today's expiry) at 1.27926" for the same book with no caution; carry each warning (also US30 "only 41 contracts") to the panel it affects. | MOVE | FREE | BUILT 31 Dec |
| C10-235 | More > Data status > Other warnings from the core | No units on "a move of 0.24 is 11.67x its typical move"; code names "macro-series: ca_short", "state-horizon". | WORDING | FREE | FIXED |
| C10-236 | More > Data status > Written by hand | "2026-12-29 … The last one is 1 days old" on 29 Dec (wrong age and grammar). | WRONG | FREE | FIXED |
| C10-237 | More > Data status > Written by hand | The Retired bucket says "FX implied vol comes from CME CVOL" while this bucket shows the CME EURUSD implied vol 132 days old: the named replacement is itself frozen (IBKR is the real replacement). | WRONG | FREE | FIXED |
| C10-238 | More > Data status > Retired on purpose | Stores of bots "paused 2026-09-29" were last written 18 Oct, 22 Nov and 24 Nov, and "OI bot state" and "OI bot trades" on 2026-12-22, after "switched off … (owner, 2026-12-03)": either the retirement dates or "switched off" is not exact; worth one look since these bots could trade. | CHECK | FREE | NOT A FAULT |
| C10-239 | More > Data status > Retired on purpose | 32 near-identical rows; one row per bot with its last write would do. | LAYOUT | FREE | FIXED |
| C10-240 | More > Data status > Reports no time | "Live spreads: not refreshed since the restart 139 min ago — this one runs every 0.2h, so it is waiting, not broken" (and the hourly Treasury auction results): jobs behind by many cycles are called "not broken". | WRONG | FREE | FIXED |
| C10-241 | More > Data status > Reports no time | The one bot that trades (Signal Copier) and three inputs read daily (COT, OANDA books, release surprises) are in the "cannot be graded" bucket; write a timestamp with the ten most-read stores. | MISSING | FREE | WISH: Upkeep timestamps, not market meaning. |
| C10-242 | More > Data status > Reports no time | A 2,800 px list of 60 rows. | LAYOUT | FREE | FIXED |
| C10-243 | fr10 summary > trader's path | Nothing in the slice goes as far as a trade (entry, level, size, what would invalidate it); the Silver card's "a close above 43.70" comes closest. | MISSING | FREE | NOT NEEDED: Owner decision 30 Dec: the site explains markets and is not a signal system. |
| C10-244 | fr10 summary > faults | The live server was redeployed at 11:39 UTC during the review, so morning and afternoon readings come from two server builds. | CHECK | - | NOT A FAULT |
| C10-245 | fr10 summary > reorganisation | Today's book, Risk state, Currency strength, Releases ahead and Risk warnings appear on Today, on Record > Calls and in Workspace. | MOVE | FREE | NOT NEEDED: Workspace is the reader's own screen, and Today's copies were merged or folded on 30 Dec. |
| C10-246 | fr10 summary > coverage | Not reached by the reviewer: Helix Live on air; buttons that send or change something; most Calendar country filters and drills; 101 of 119 Info map folds; Replay markets other than EUR/USD; hidden parts of clipped Workspace panels. | CHECK | - | NOTE: about what the review covered, not a fault |


## Cross-tab contradictions touching these slices

One row per entry of `cross-conflicts.md` whose locations include a tab in slices fr07 to fr10. Entries left out because none of their locations is in these slices: A7, A9 (with its widened entry and addendum), A19, A20, A21, A23, A24, X6, and the A3 addendum (Pair and Deep dive only).

| ID | Where | Issue | Kind | Data | Status |
|---|---|---|---|---|---|
| CX-001 | A1: header chip, Pair, Today, Record > Calls > Book intelligence, Macro > Markets & FX (Risk appetite, Risk state, summary sentence), Insight > Risk flags, More > Workspace | "RISK-ON" and "CALM" are shown at the same time under the same name "risk state": one is the risk-appetite score, the other the count of stress flags (0 of 5); on Macro > Markets & FX both words sit on one tab. (dup of C10-178) | CONTRADICTION | FREE | FIXED |
| CX-002 | A2 (with addendum): Today, Pair, Currencies, Chain, Macro > Rates & central banks, Curve & yields | The Fed policy rate is printed five ways: "4.00-4.25%", "4.125%", "4.13%", "400bps - 425bps" / "4-4.25%", plus "4.14%" (a different series, dated 24 Dec, called "policy rate" in analyst text and on Chain > Global read). (dup of C08-007; the 4.14% part is not in a slice row) | CONTRADICTION | FREE | FIXED |
| CX-003 | A3: Today > Rates overnight, World monitor, Pair, Currencies, Macro > Curve & yields (Rates overnight, Global yields), Macro > Credit & liquidity > Financial conditions | The euro 2-year yield is 3.02% (24 Dec, marked STALE) on six panels and 3.07% (28 Dec) in the Financial conditions hover; the 2-year gap to the US (-182.8bp) is built on the 3.02. | CONTRADICTION | FREE | FIXED |
| CX-004 | A4: Insight > Economies, Pair, Currencies, Macro > Economy, Macro > Rates & central banks (Taylor rule, eight cards), Calendar grid | Macro prints differ between the engine series and the official print with no label outside Insight: euro CPI "3.6 / 3.63%" (Taylor rule, eight cards) against 3.7% (Calendar grid, Economy); Swiss CPI 1.5 / 1.48% against 1.4%; UK GDP 0.74% against 0.6%; NZ GDP 0.60% against 0.3%. | CONTRADICTION | FREE | LABELLED |
| CX-005 | A5: Insight > Economies, Macro > Rates & central banks > Taylor rule, Currencies, Macro > Economy | Swiss unemployment is 5.3% (OECD harmonised, Taylor rule and Insight) against 3.1% (national rate, Currencies and Economy): 2.2 points apart. | CONTRADICTION | FREE | FIXED |
| CX-006 | A6: Insight > Economies, Macro > Rates & central banks > Taylor rule, Currencies, Macro > Economy | Japan unemployment is 2.4% (October, OECD series, on the Taylor rule) against 2.5% (November, released 24 Dec) elsewhere: an older print beside a newer one. | STALE | FREE | FIXED |
| CX-007 | A8: Currencies, Macro > Rates & central banks (one row per bank, Taylor, futures fold, Meeting by meeting), Today and Curve & yields > Rates overnight | The RBA 12-month priced path reads "-46bp", "-47bp" and "-46.5bp" for one stored -46.5 (rounded toward zero in one place, away in another). (dup of C08-001) | CONTRADICTION | FREE | FIXED |
| CX-008 | A10: World stress strip, Macro > Credit & liquidity > The plumbing read, Pair, Currencies | Dollar basis in the 06:52 analyst text differs from the live strip: EUR -3.2bp against -2.3 / -2, CHF -38.9 against -37.2, GBP 5.1 against 4 / 4.4, JPY -10.8 against -11 (old text beside a later pull; classed as drift, low). | STALE | FREE | FIXED |
| CX-009 | A11: Markets > Pair, Positioning > Retail crowd, Currencies > JPY pop-up | Retail positioning in USD/JPY is 65-66% long (Pair NOW block; Positioning > Retail crowd, undated) against "99.4% long" in the analyst text on Pair and Currencies: a wrong field or a second definition. | CONTRADICTION | FREE | FIXED |
| CX-010 | A12: Macro > Markets & FX (fear complex, radar, Risk state, Risk appetite, Seven lenses), Today, Pair, Insight, Options > Fear gauge, Record > Calls > Bigger-day signals, Analytics > Build a scenario | VIX "now" is 14.82 (24 Dec close, undated) on the fear complex and 15.43 / 15.4 (28 Dec) on every other panel; the fear-complex feed stopped at 24 Dec and labels its value "now". (dup of C07-102) | CONTRADICTION | FREE | FIXED |
| CX-011 | A12 addendum: Macro > Markets & FX (fear complex, radar, SKEW research fold) | SKEW "now" is 152.37 (24 Dec, 85th percentile of five years) and 153.7 (28 Dec, 87th of the post-break period) on one tab. (dup of C07-292) | CONTRADICTION | FREE | FIXED 2026-12-29 (the live check compares the SKEW close on both routes every 10 minutes) |
| CX-012 | A13: World monitor, Macro > Rates & central banks (BoE fold bar and chip, Meeting by meeting), Currencies, More > Data status | The age of the 17 Dec UK curve reads "6 TRADING DAYS OLD", "CURVE DATED 11 DAYS AGO · VERY STALE" and "12 DAYS OLD": trading against calendar days, and two calendar counts. (dup of C08-008) | CONTRADICTION | FREE | FIXED |
| CX-013 | A14: Markets > Assets > Vol clock tile, Options > Levels > S/R zones, OI Replay > Selected day, Deep dive | One day's size is given before and after the event adjustment without saying so everywhere: gold 1.26% / 45.58 (Vol clock tile, OI Replay) against 1.18% / 42.6 (S/R zones); EUR/USD 0.31% against 0.29%; S&P 80.3 against 75.6. (dup of C09-032) | CONTRADICTION | FREE | LABELLED |
| CX-014 | A15: Chain > The chain today, Chain > Timeline, Insight > Cross-asset, Macro > Rates & central banks > Rates and policy board | The Chain says "US 10Y yield no data" for 5 days while its own Timeline, Insight and the Rates and policy board show +6bp (2-year +4bp): the chain feed lacks a yield series the other panels hold. | BROKEN | FREE | FIXED |
| CX-015 | A16: Markets > Pair > Level ladder, Asset card, Markets > Chart, Options > The read > Live gamma chart, Insight > Level engine | The same named forecast line has two prices: EUR/USD "high p75" is 1.07091 on the Pair ladder ("chosen forecast") and 1.07151 on the Chart ("best per line") and the Options live gamma chart; gold 3652 against 3653.94 / 3653.9. The live gamma chart and the Asset card do not say which set they draw. | CONTRADICTION | FREE | FIXED |
| CX-016 | A17: Markets > Monitor, Record > Calls > The calls against the tape | Next high-impact release: "USD FOMC Meeting Minutes, 33 hours" on Monitor against "none in 48h" on the Calls tape card. (dup of C10-083) | CONTRADICTION | FREE | FIXED |
| CX-017 | A18: Currencies > USD pop-up, Chain > Global read, Pair, Macro > Rates & central banks > eight cards | US 10-year minus CPI is 1.31% in the USD pop-up header (28 Dec close 5.04 less 3.73) and 1.24% on the same pop-up's chip, the Chain, Pair and the Fed card (November monthly average 4.97 less 3.73); neither says which yield it used. | CONTRADICTION | FREE | FIXED |
| CX-018 | A22 (with addendum): Currencies (Priced vs desk fold, pop-ups), Today map, Insight, Macro > Rates & central banks (one row per bank, eight cards, statements board) | Central-bank tone: the analyst quote says BoE 0.35 "HAWKISH", BoC 0.60 "HAWKISH", SNB 0.30 "HAWKISH" while every chip says NEUTRAL (BoE 0.35, BoC 0.45, SNB 0.45): the text carries older scores and its own word thresholds (RBA minutes "-0.15, MIXED" against statement "HAWKISH 0.55" is named in the quote). | CONTRADICTION | FREE | FIXED |
| CX-019 | A25: Macro > Credit & liquidity > Dollar plumbing, Macro > Markets & FX > Cash and funding | The Fed reverse-repo percentile is 14th (28 Dec) on Dollar plumbing and 10th (23 Dec) on the Cash and funding state row: two as-of days for one daily series. (dup of C07-072) | CONTRADICTION | FREE | FIXED |
| CX-020 | A26: Macro > Markets & FX (Commodity currencies against their exports, Terms of trade) | The commodity export basket's 12-month change is AUD 8.4% against 21.8%, NOK 49.1% against 81.7% and CAD 13.4% against 13% on one tab (official monthly index against the desk's daily basket); neither panel points at the other. (dup of C07-249) | CONTRADICTION | FREE | FIXED |
| CX-021 | A27: Calendar grid, Insight > Economies, Macro > Economy, Calendar > After the print: Jobs reports | UK average earnings for the 15 Dec release is 3.3% on the Calendar grid, Insight and Economy and 3.4% in Jobs reports (two series under one name, or a revised print). (dup of C10-038) | CONTRADICTION | FREE | FIXED |
| CX-022 | A28: Options > Levels > Level orders, Pair > Options card | Option-wall ranks changed inside one morning: EUR/USD "put wall 2 at 1.0641" at 10:01 and "put wall 1 at 1.0665" about 11:00; gold "put wall 2 3587.0" then "put wall 2 3537", though the book is one 06:45 capture (unsure: a second capture or ranking relative to spot). (dup of C09-044) | CHECK | FREE | FIXED |
| CX-023 | X1: Macro > Rates & central banks > The Fed path against the yields (and Currencies > USD Key drivers) | "5D" and "20D" mean sessions on the curve pills (2Y +4bp, +16bp) and 7 and 28 calendar days on the ribbon and table beneath (2Y -1bp, +11bp): the sign of the 2-year's 5-day move flips in one panel, and this is the source of the "+11bp" in the USD Key drivers sentence. (dup of C08-079) | CONTRADICTION | FREE | FIXED |
| CX-024 | X2: Macro > Markets & FX > state card chain row, Chain > The chain today, Deep dive | Gold, copper and bitcoin "about 20 sessions" each carry two values in one panel because links ending on the dollar or high yield are measured to 24 Dec: gold -1.6% and +1.3%; copper -1.9% and +1.0%; S&P +1.7% and +2.9%; Nasdaq +4.7% and +6.9%. Named on Chain, unnamed on Macro. (dup of C07-134) | CONTRADICTION | FREE | LABELLED |
| CX-025 | X3: Options > Vol & structure > Options skew, Macro > Markets & FX > Options skew, Deep dive, Options > The read (six tiles) | Risk reversal has the opposite sign on Options > The read: EUR/USD -0.71 against +2.35; gold -1.09 against +0.55; S&P -4.23 against +2.94 (call minus put against put minus call, and a different wing definition). (dup of C09-012) | CONTRADICTION | FREE | FIXED |
| CX-026 | X4: Macro > Markets & FX > Options skew, Today > Desk alerts, Options > Vol & structure > Options skew | The Nasdaq risk reversal -2.95 is labelled "1 month" on Macro and in the Today desk alert and "RR 1W" on the Options skew table (1M blank): a 1-week fallback shown under a 1-month heading. | WRONG | FREE | NOT A FAULT |
| CX-027 | X5: Markets > Chart, Options (Option lines, The read, Live gamma chart, Terrain, Level orders, Gamma by price level), OI Replay, Pair, Currencies | "Gamma flip" has three to five prices per market (EUR/USD 1.07391, 1.0661, 1.0994; gold 3620.45, 3643.51, 3633.3-3634.1, 3590.1). Real fault inside it: "GEX flip" is 3643.4-3643.7 on five panels but 3647.8 on the Gamma by price level row label (S&P 7320.8 against 7324.5), because that table labels the row by a price bucket. (first part dup of C09-174) | CONTRADICTION | FREE | FIXED |
| CX-028 | X7: Macro > Credit & liquidity (Credit spreads, headline word), Macro > Markets & FX > Seven lenses | The US high-yield spread's three-year percentile is 92 on Credit spreads and 91 on the headline word and Seven lenses. (dup of C07-004) | CONTRADICTION | FREE | FIXED |
| CX-029 | X8: Chain > The chain today, Macro > Markets & FX state line (seen on the Morning walk) | Chain links testable over 20 sessions: "1 of 16 testable links broken" on Chain against 15 on the Macro state line (low; one reviewer's reading, and the Macro reviewer did not record the line). | CHECK | FREE | FIXED |
| CX-030 | X9: Currencies > EUR and CHF pop-ups, Pair, Macro > Credit & liquidity > Financial conditions, Markets & FX > Yields live, Curve & yields > Global yields | The euro and Swiss 10-year in the currency pop-up are November monthly values ("10Y 3.3", "10Y 0.58") against the daily 3.33% (28 Dec) on Financial conditions, Yields live and Global yields; the USD pop-up uses the daily 5.04. | STALE | FREE | FIXED |

## Counts

Per slice and Kind:

| Slice | Rows | WRONG | CONTRADICTION | STALE | MISLEADING | BROKEN | WORDING | LAYOUT | MISSING | MOVE | CHECK |
|---|---|---|---|---|---|---|---|---|---|---|---|
| fr07 Macro > Credit & liquidity, Markets & FX | 314 | 5 | 36 | 12 | 31 | 5 | 25 | 56 | 94 | 44 | 6 |
| fr08 Rates & central banks, Curve & yields | 194 | 10 | 23 | 10 | 16 | 4 | 17 | 25 | 56 | 30 | 3 |
| fr09 Options, Positioning, OI Replay | 179 | 7 | 38 | 5 | 17 | 9 | 16 | 30 | 35 | 17 | 5 |
| fr10 Calendar, News, Helix Live, Record, More | 246 | 13 | 28 | 8 | 28 | 15 | 32 | 39 | 42 | 32 | 9 |
| Cross-tab contradictions | 30 | 1 | 23 | 3 | 0 | 1 | 0 | 0 | 0 | 0 | 2 |
| Total | 963 | 36 | 148 | 38 | 92 | 34 | 90 | 150 | 227 | 123 | 25 |

Slice rows only (C07 to C10): 933. Cross-tab rows: 30, of which 17 repeat a slice row (marked "dup of") and 13 are new.

Data: FREE 952, PAID LATER 5, not applicable 6.

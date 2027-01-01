# Four markets, one puzzle: mood, demands, uncertainty, expectations (whiteboard)

| | |
|---|---|
| Lane / source | informational / jessinskip |
| Speaker(s) | JS = Jessinskip |
| URL | https://www.facebook.com/share/v/19WSbAg42J/ |
| ReelScribe id | j5714nwcxzm0base19bsr2dhc18n6h16 · 7:38 |
| Recorded | posted 2026-03-28 03:03 UTC (Friday night, US) |
| Processed | 2027-01-01 (pasted in a session with six whiteboard screenshots) |

## Lesson
Each market answers a different question, so no single one explains a move. **Stocks = investor mood** (who is buying or
selling). **Treasuries = what investors demand** (the yield they want for growth, inflation and tying money up).
**Options = uncertainty** (how much movement is being paid for). **Prediction markets = expectations** (a yes/no price per
event). Stocks show *that* money is moving but not *why*. Her order is: see the stock move, check yields, ask whether
yields moved on growth or inflation, check the VIX, then use event odds to help settle the why. The economy feeds in
through people: jobs → spending → company revenue, and savings → back into stocks or bonds.

## The whiteboard
- **Stock market**: companies → earnings (revenue, costs) → share price ← analyst and investor expectations.
  Cyclical: IT, communication services, industrials, materials, consumer discretionary, financials, real estate.
  Defensive: utilities, consumer staples, energy, healthcare.
- **Treasury market**: bills, notes, bonds on an upward curve (drawn 1% to 4%). Loans under each: bills = high-yield savings,
  credit cards; notes = car loans, mortgages; bonds = corporate loans, student loans. Yield = investor demand, from
  growth and inflation expectations. A second curve slopes down.
- **Options market**: calls and puts, speculation and hedging, premium → S&P 500 options → VIX, the "uncertainty index".
- **Prediction markets**: yes/no on recession in 2026, inflation higher, the Fed raising rates, GDP higher.
- **Economy**: consumers and producers, upper / middle / lower income, whose dollars go to stocks or Treasuries.

## Approach
- **Question**: what is each market telling me, and which one explains the other?
- **Evidence**: none. This is a teaching frame, with no data and no example day.
- **Habit**: see a move, then look for the reason in a *different* market before naming one. She says plainly when the
  first look doesn't settle it ("we actually don't know").

## Claims
| # | Claim (speaker) | Type | On file? |
|---|---|---|---|
| 1 | Scared money goes to defensives, risk-on money to cyclicals (JS) | mechanism | Shown, not tested: the XLY/XLP, XLI/XLU and tech/utilities ratios are in `js/terminal/spreadsLibrary.js`; XLY/XLP has no Evidence Book entry. UNTESTED as a lead |
| 2 | Yields rise on growth or on inflation, and the yield alone doesn't say which (JS) | mechanism | PARTLY: `stock-bond-flip` CONTEXT (the stock/yield correlation sign marks the regime); `yield-ladder-eurusd`, `yield-ladder-nq` (yields split into real, breakeven, term premium) |
| 3 | Higher growth expected → the curve steepens (JS) | mechanism | Too simple, see corrections. `curve-inversion` NULL: steepening episodes were followed by worse Nasdaq returns than inversions (n=6 steepenings) |
| 4 | "If there's slower growth, the Fed will raise the front end of the curve" (JS) | mechanism | Cause and effect reversed, see corrections |
| 5 | The VIX is "the uncertainty index", not the fear index (JS) | understanding | ON FILE: same claim as her [VIX clip](2026-11-15-vix-uncertainty-index.md); lesson `vix-uncertainty-not-fear` |
| 6 | Prediction markets give "more clarity" on why yields are rising (JS) | mechanism | UNTESTED. We hold the feeds (`event-odds` Kalshi, `political-odds` Polymarket) but no Evidence Book entry on them |

## Corrections (desk, not JS)
- **Claim 4.** The Fed raises rates to fight inflation or an overheating economy. That lifts the front end, and investors
  then expect slower growth and later cuts, which holds the long end down and flattens or inverts the curve. When growth
  actually slows the Fed usually *cuts*, and the curve steepens from the front.
- **Claim 3.** So a steeper curve isn't always good news: ask which end moved (`knowledge/rates.md`, 2026-12-08).
- **Claim 5.** Implied vol is the expected *size* of the move. She says "directional move of some sort", then correctly adds
  that we don't know which way.
- **Claim 6.** The direct way to split growth from inflation is breakeven against real yield, which we already hold. Event
  odds are a cross-check, and a price isn't a pure probability (fees, thin markets, risk premium).
- **Loan labels.** Federal student loan rates are set off the 10-year note, not the 30-year bond. Many corporate
  loans float off short rates.

## What we could learn
- "Name the move, then find the why in another market before saying it." ALREADY DO in structure: `js/macroChain.js` judges
  links between markets, and the "How Markets Talk to Each Other" lessons teach it.
- Her four plain labels (mood, demands, uncertainty, expectations) are a good first line for a beginner.

## Research ideas
Not carded. Claims 2, 3 and 5 are covered above. Claim 1 (do cyclical/defensive ratios lead the index?) and claim 6 (do
event-odds changes line up with the breakeven or the real-yield part of a yield move?) are untested, but she gives no
horizon or threshold, so a card would be our idea, not hers. Claim 6 also depends on how much odds history is stored.

## Routes
- Knowledge -> `education/knowledge/macro.md`: the four-market frame, tagged `reasoning`, with the curve correction.
- Teach -> `education/knowledge/LESSON_CANDIDATES.md`: an opener for the existing cross-market series.

## Quotes
- "Remember, the stock market is not the economy, but it is impacted by the economy." (1:39)
- "The stock market and the treasury market are in a little love triangle. They are competing for your money." (4:18)
- "Is it because of growth or is it because of inflation expectations? We actually don't know, and we need to interpret that." (6:36)

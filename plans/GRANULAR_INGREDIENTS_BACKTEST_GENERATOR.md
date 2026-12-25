# Granular Ingredients Backtest System Generator

Status: **idea, saved 2026-12-25. Nothing is built and nothing is approved to build.** Two clickable wireframes exist.

## The idea

Choose from the data we hold, see which analyses that data makes possible, snap single analyses together (AND / OR), and get a
backtest with an honest verdict. Example from the owner: gamma flip + call wall + value area high.

The cooking words (ingredients, recipes) are the owner's analogy for how it should feel. They are not the page's wording.
The owner wants the desk terminal's look and level of quality.

## The flow

1. **Data**: a market, then the data held for it (1-minute prices, futures volume, options open interest, implied volatility,
   yield spreads, positioning, economic releases).
2. **Analysis**: single pieces that data opens up (VWAP, POC, naked POC, value area high and low, call wall, put wall, gamma flip,
   max pain, prior day high and low, day filters). Each carries its Evidence Book verdict.
3. **Idea**: every piece gets one job (filter, entry, lines up with the entry, take profit), then "turn back" or "break through", then why.
4. **Edge**: the idea against 100 randomly placed lines, counting every idea tried.
5. **Risk**: loss per trade in money, the losing run to expect, chance of a 10% drawdown.

It can also start from a plain-English sentence. A language model turns it into rules, using only parts in the library, and shows
what it assumed. It never decides whether an idea is good.

## Wireframes

- `plans/mockups/backtest-generator/beginner-guided.html`: five guided steps for a first-day trader. The latest version.
- `plans/mockups/backtest-generator/advanced-terminal.html`: ten pages for a system builder, with first check, luck bar, risk and prop challenge.

Both use made-up trades with zero edge. The verdict labels came from the Evidence Book. Which data each market has is not checked.

## What it can and can't do

- It tests ideas. It does not find edges. An unlimited search always finds something that looks good, so **every run must count**
  in one lasting trial count.
- Most single levels are banked null or underpowered against comparison lines. The page has to say so.

## What exists to build it from

- Data list: `/api/data-catalogue`, `/api/core/catalogue`. Verdicts: `js/deskEvidence.js`.
- Study runner: `js/harness/runStudy.mjs`. Results page and trade format: `system-backtest.html`, `js/systemExports.js`.
- Level tester with comparison lines: `scripts/profile-levels-suite/lib.py`.

## What is missing

- One shared definition of a "piece" (inputs, start date, no-lookahead rule, verdict id).
- AND / OR conditions, an intraday engine that runs a combination, and a service to run it.
- The lasting trial count.
- A handover from a finished idea to a pre-registration.

## If it is picked up

1. Data page and first check only (is the data there, are there enough trades, was it already tested). No backtest engine needed.
2. Nasdaq and gold with about ten pieces. It must reproduce banked results, such as the POC null, before anyone relies on it.
3. The rest.

Settle first:
- Who it is for. Showing CME options or futures data to other people needs a licence check.
- The advanced wireframe keeps the last years sealed. The standing rule is that analysis shows all data, so sealing needs the owner's yes.

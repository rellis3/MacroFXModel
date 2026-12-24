# Paper straddle book (options stage 2): pre-registration

Owner go 2026-12-14 ("Yes build the paper straddle bot"). Written before the first trade. Book §49 item 7 is stage 1.

## Question
C.OG (snippets 17, 17b): when the vol layer says a big move is coming, buy a direction-free long straddle and profit from the
move. Does buying the at-the-money straddle when the frozen checkpoint engine's odds are high, and only when the options are not
dear against our forecast, earn more than buying the same straddle at every checkpoint?

## Book (frozen)
- Markets: GOLD on GC options (COMEX), NQ on NQ options (CME), EURUSD on 6E options (CME). S&P joins when SPX500 is on the live engine.
- Checkpoints: the live engine's 30-minute checkpoints 07:00-20:00 London (`/api/vol-line-engine`, frozen BE1 cp engines).
- Straddle: nearest expiry at least one calendar day out (no same-day options), strike nearest the future, 1 call + 1 put.
- Entry price: the sum of the two **asks**, from a delayed IBKR quote taken at least 25 minutes after the checkpoint (the feed
  lags 10-15 min, so the quote reflects the market at least 10 min after the decision; no price before the decision is used).
- Exit: the sum of the two **bids**. Time stop: first quote at least 145 min after the checkpoint (market time >= 120 min on).
  Premium stop: marked bid-sum <= 60% of the entry cost. Target: marked bid-sum >= 200% of the entry cost. Marks every 15 min.
- One contract each. No delta hedge in v1.
- Paper orders are also sent to IBKR paper account DUR250523 (refused unless the account id starts with DU, port 4002). Their
  fills are logged but **not scored**: paper fills on a delayed feed are not a market.

## Three books from the same quotes
1. **Every checkpoint** (benchmark): every checkpoint enters.
2. **Signal**: engine odds p >= 0.30 (about twice the 12-20% base rate; the top fifth averages 0.29-0.70 on the frozen forward rows).
3. **Signal + not dear (the traded book)**: p >= 0.30 and the straddle's implied daily vol (mean of the two IVs / sqrt 252)
   <= 1.10 x the engine's daily sigma for the day.

## Score
Per trade: P&L as % of entry cost (bid-sum out minus ask-sum in, over ask-sum in), and in dollars.
**Pass (VALIDATED):** the traded book's mean % P&L minus the every-checkpoint book's, day-bootstrap 95% range clear of 0,
**and** the traded book's own mean % P&L > 0 with its range clear of 0, both halves of the sample positive.
**NULL:** the difference's range covers 0 or is negative at the judge date. **UNDERPOWERED:** fewer than 150 traded-book trades.
**Judge:** at 150 traded-book trades or 2027-06-30, whichever comes first. Read monthly; no rule change before the judge date.

## Expectation (a guess, labelled)
Stage 1 found realised vol does not beat implied at one to two weeks, and the one-day pass was mostly recent realised vol that
the option market also sees. I expect the every-checkpoint book to lose roughly the spread plus two hours of decay per trade,
and the signal books to lose less but not to be positive: NULL or UNDERPOWERED.

## Files
`scripts/straddle-paper/bot.py` (one run every 15 min, task "MacroFX straddle paper", hidden), `score.py`; logs in
`%LOCALAPPDATA%/MacroFX/straddle_paper/` (`state.json`, `checkpoints.jsonl`, `trades.jsonl`, `orders.jsonl`).

## Amendments
- **2026-12-20, PRE-RESULTS (0 traded-book trades scored).** Operational guard, not a rule change. The IB Gateway was down from
  16 Dec, leaving 252 entries waiting with no age limit, which would have been bought days late at the next live quote.
  Now an entry not priced by checkpoint + 75 min is written to `trades.jsonl` as `status: stale` and never entered
  (normal entries price at +25 to +70 min), and a position whose exit is priced more than 30 min after its due time is closed
  with `exit_late: true` and left out of `score.py`. Entry, exit, stop, target and book rules are unchanged.
- **2026-12-24, PRE-RESULTS (0 traded-book trades entered or scored).** Operational fix, not a rule change. A straddle that expired while the Gateway
  was down could no longer be looked up, and the bot crashed on it in every round from 21 Dec, so nothing was marked or closed after 15 Dec.
  A position whose options expired before an exit quote is now written as `status: expired_unpriced` with no P&L and is never scored;
  positions still in their exit window are marked first. Entry, exit, stop, target and book rules are unchanged. All positions affected
  were every-checkpoint (benchmark) entries, so that book has a gap from 15 to 24 Dec.

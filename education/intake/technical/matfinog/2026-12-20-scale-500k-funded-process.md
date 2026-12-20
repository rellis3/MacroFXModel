# How to scale a $500k funded account with a bulletproof process (live session)

| | |
|---|---|
| Lane / source | technical / matfinog |
| Speaker(s) | MC = Matteo Conti (MatFinOg; runs an automated hedge fund, sells "The Institutional Protocol" community and its prop desk software, the subject of this video). FV = Fabio Valentini, mentioned only |
| URL | https://www.youtube.com/watch?v=_p0sQu9wsnk |
| ReelScribe id | j579gmmz0tm6m0mshmnd1xk9jn8mebgs · 30:36 |
| Recorded | unknown (2026; filmed in Dubai after a live session with FV) |
| Processed | 2026-12-20 |

## Lesson
The process MC says he follows every day: (1) a pool of coded strategies, (2) a **health check** that compares each
strategy's last 100 trades with Monte Carlo bands from its own history, (3) run only the strategies in "good health"
(drop "warning" and "critical"), (4) let the tool size each one for the account's rules (here an IQ Capital $500k funded
account: Relative Strength 12, Twin Continuation 17, Overnight Bias 20, Noise 25 micros), (5) automate on a VPS. The
health rule is the useful idea: a strategy is switched off when its recent drawdown is beyond the 99th percentile of
its simulated drawdowns over 10, 20, 30, 50 and 100 trades, because you cannot tell alpha decay from bad luck and
"we don't want to have the strategy running in the eventuality that the alpha decay ... is going to blow up all our
accounts". It is switched back on when it recovers. The day itself (+$9,000 open P&L, one day) proves nothing and he
half-says so.

## Approach
- **Question**: which strategies to run today and at what size, given a firm's rules; not "will this trade win".
- **Evidence**: per-strategy history plus Monte Carlo of performance and drawdown over 10/20/30/50/100-trade windows;
  the last 100 trades placed in those bands. Status words: good health / warning (drawdown getting severe, performance
  still near expected) / critical (drawdown above the 99th percentile; Vol Break example "2nd percentile of
  performance, drawdown above the 99th percentile" across windows).
- **Kill rule**: critical → do not run. Warning → do not run (for this session). Reinstated when back in band.
- **Sizing**: tool output for the account; the expected day at this size: "worst day ... $20,000, best day $55,000,
  expected day is $2,000" (as transcribed; the best-day number looks garbled).
- **Habit**: run on a co-located VPS (Chicago) so a dropped connection does not stop the bot; convert the code to the
  platform the firm allows (PowerLanguage → C# for Quantower); the same strategies run on four Apex 50k accounts with a
  quoted 56% chance of a payout, against an industry rate he gives as 3.5% of accounts reaching a payout.
- **Strategy pool**: public strategies plus winners of the community's "strategy of the month" competition (Twin
  Continuation is one: "in sample was around 2023, all of this is out of sample"; currently "above the 99th
  percentile" of its simulations).
- **Discretion vs systematic**: FV is "top 1%" of discretionary traders he has met, but only ~1 in 1,000 can trade
  that way; a validated systematic process is repeatable and scalable. Judge by expectancy over 30–100 days, not a day.

## Claims
| # | Claim (speaker) | Type | On file? |
|---|---|---|---|
| 1 | Switch a strategy off when its recent drawdown is beyond the 99th percentile of its Monte Carlo drawdowns (10–100 trades), back on when it recovers (MC) | method | PARTLY: lesson #20 (track each leg against its backtest bootstrap band; DON'T DO) is the same idea for forward records. `js/systemReview.js` has a causal equity-curve filter (last k = 10/20/50 trades mean R > 0), built, no banked verdict. No study of a drawdown-percentile gate. UNTESTED as a rule |
| 2 | Running only "good health" strategies makes success more likely (MC) | trading | UNTESTED. Equity-curve switching is a bet that strategy returns are autocorrelated. It needs a test against always-on, with the off periods' missed trades counted |
| 3 | Twin Continuation is above the 99th percentile of its simulations, so run it (MC) | trading | Not checkable. A competition winner is selected on its results (selection bias; many entrants, best one shown): its "out of sample" record is the selection window. Our rule: trial ledger and lockbox (`research-protocol`) |
| 4 | Four Apex 50k funded accounts on these four strategies have a 56% chance of a payout; industry 3.5% of accounts reach payout (MC) | trading | PARTLY: lesson #28: no zero-edge twin. The 3.5% base rate is an industry claim with no source given |
| 5 | Noise strategy (bands from the open) is one of the four run (MC) | trading | ON FILE: `noise-area-momentum` UNDERPOWERED (NQ net Sharpe 1.23 [0.78, 1.69], ES misses); `prop-all-systems`: noise-area-momentum-NQ is the one system that beats its zero-edge twin on both firms (FTMO 1% funded 78% vs 27%), CONTEXT, confirmation prereg next. MC's version may differ in details (not shown) |
| 6 | Relative Strength: long NQ when it outperforms the S&P, short when it underperforms (MC) | trading | UNTESTED as an intraday NQ–ES spread rule here. Nearby: `pairs-spread` agenda. Not specified enough to test (lookback, threshold, time not given) |
| 7 | Overnight Bias: open in the top/bottom third of the overnight range arms a long/short on a break of the first 15-min bar (MC) | trading | See the overnight-drift sibling note. Market-stats §5: US 15-min range first break holds a little more than random (CONTEXT) |
| 8 | Systematic beats discretionary because it is repeatable and scalable (MC) | opinion | Agrees with lesson "test discretion from an ex-ante ON/OFF log" (#24); not evidence |

## What we could learn
- **A per-strategy health band from its own simulated distribution, checked before each session** → DON'T DO, and it is
  the second source after QG for lesson #20. We judge forward records at a fixed date. The change: for each live or
  shadow system (the signal copier first, since it trades), store the backtest bootstrap band of drawdown and mean R
  for 10/20/30/50/100-trade windows and show where the live record sits. That is a display and an alarm, not a kill
  rule, until the kill rule is tested.
- **The kill rule itself must be tested, not assumed** → DON'T DO. Turning a strategy off after a bad run and back on
  after a good one is an equity-curve filter. With i.i.d. trades it changes nothing in expectation and costs the
  rebound. It only helps if trade outcomes are autocorrelated or the edge really decays. Testable on our banked trade
  streams. See the card.
- **Strategy-of-the-month winners as candidates** → DISAGREE as evidence. Selection on outcome across many entrants is
  the multiple-testing case our trial ledger exists for (Disagree row "what profitable traders do"). A winner is a
  candidate for a prereg with a forward record, not a strategy to run.
- **Simulated worst/expected day at the chosen size, shown before the session** → ALREADY DO in part (stop-risk map
  p99, Size slot); worth a line in the live cockpit if not there.
- **VPS / co-location / one code base ported to the firm's platform** → ALREADY DO (bots on servers, kill switch,
  `MD files/TRADING_SAFETY_LAYER.md`). Nothing new.

## Research ideas
- **Does a drawdown-percentile gate beat always-on?** Variable: for each banked system's trade stream, the live
  drawdown over the last n trades as a percentile of that system's own bootstrap drawdown distribution (fitted on the
  first half only) · condition: gate off above the 95th / 99th percentile, on again below the 80th · horizons: n = 10,
  20, 30, 50, 100 trades · noise threshold: bootstrap CI on the gated-minus-always-on difference in mean R and in max
  DD; a shuffled-order control (same trades, random order) where the gate must show ~0 gain · benchmark: always-on,
  and a random gate with the same time-off share · what it changes: if it beats the shuffled control, add it to the
  bot risk gate and the prop simulation; if not, the health band stays a display only. Fits `prop-ev.md` (Q4 family:
  live guards change pass rate) or `portfolio-construction.md`. Not carded (shared file).

## Routes
- Method → lesson #20 second source (MatFinOg) → propose the research-protocol edit (forward records read against the
  backtest band per n-trade window); new DISAGREE line: competition winners as candidates, not evidence.
- Test → drawdown-percentile gate card.
- Build → "strategy health band" on the bot cockpit / signal copier page: where the last 10–100 trades sit in the
  system's own backtest band (display only).
- Reasoning → how a systematic desk picks today's strategies.

## Quotes
- "We don't know if there is alpha decay, if the strategy stopped working, or if the strategy is going to recover. But we don't want to have the strategy running in the eventuality that the alpha decay then ... is going to blow up all our accounts." (MC)
- "There is less than 1% probability that we should get this drawdown over 10 trades, 20 trades, 30 trades, 50 trades. So it makes no sense for us to run this one live." (MC)
- "I only use the last 100 trades to give us an idea if the strategy should be run or not." (MC)
- "You pick one day, you don't know which one if it's going to be the right day for your P&L. What matters is that this is a repeatable process." (MC)

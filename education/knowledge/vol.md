# Vol: realised and implied vol, options, dealer gamma

Supporting knowledge, not evidence (see README).

### A one-day option is cheap because it is short, not because it is good value (2026-12-04, Nicholas Crown, informational)
Option premium grows with roughly the square root of time, so a one-day at-the-money option costs about 1/√21 ≈ 1/4.6 of a
one-month one at the same vol. A CME yen option (¥12.5m) is about $900 for a month at 10% vol and about $200–250 for one day.
Turn a premium into the vol it implies before calling it cheap: at the money, premium ≈ 0.4 × σ × √T × notional, so
$250 on a one-day yen option is ≈13% annualised, an event premium over a typical 9–11%. The break-even move is premium ÷
notional (0.32%, about 0.5 yen on USD/JPY at 161). NC called it a "lotto ticket" with the odds tilted to the buyer before
payrolls and intervention risk. The tilt is not shown, and event options are usually priced above what they pay out.
Status: UNTESTED (FX event-option P&L: our CME IV archive starts 2026-07-30). Tags: mechanism, options, fx, events.
Source: [note](../intake/informational/crown/2026-12-04-yen-1dte-lotto.md)

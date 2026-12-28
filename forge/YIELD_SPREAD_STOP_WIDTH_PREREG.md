# yield-spread-stop-width: does a wider stop beat the journal's 0.6 sigma stop on the yield-spread trades?

**Pre-registered 2026-12-28, before any outcome of a real trade was computed.** Only shifted-date control trades had been scored (§5).

| | |
|---|---|
| ID / ledger id | `yield-spread-stop-width` |
| Branch | `claude/eager-rubin-u9sbo5` |
| Register row | `plans/RESEARCH_REGISTER.md` → `yield-spread-stop-width` |
| Data | EURUSD, GBPUSD, USDJPY, AUDUSD, USDCAD, USDCHF; OANDA hourly mid bars; 2005-04-01 → 2026-08-21 (lockbox cut). FRED GS2 and the six foreign rates the live plan uses (Bank Rate for GBP) |
| Seed | `20261228` |
| Uncertainty | bootstrap over calendar months of entry, all pairs together, blocks of 2 months, B = 2000 |
| Scripts / outputs | `scripts/yield-spread-stop-width/` → `analysis/output/yield-spread-stop-width/` |
| Harness | own script: `runStudy.mjs` has no intraday stop path |

## 1. The claim

Owner, 2026-12-28: "backtest wider stops for the yield-spread trades". The Signal Journal closes its paper trades at 0.6 of the
day's forecast sigma (Amendment 1). All three trades so far were stopped on their first day. Claim: a wider stop gives a better
net return per trade than 0.6 sigma.

## 2. Why it is not already settled

`evidence-check` 2026-12-28: no stop width has been tested on this book. `yield-spread-sleeve` (context) has no stop.
`meta-label-proper` (null) used one fixed ±2 sigma barrier and US rates dated about a month early. `swing-noise-stop`
(underpowered) and `river-stops` (null) are different entries. The entry signal is not re-tested as a new claim: its honest
record is already Sharpe 0.09.

## 3. Definitions, fixed in advance

- **Setup:** the journal's rules unchanged. z of (GS2 − foreign rate) over 90 calendar days; enter at |z| ≥ 2; leave at
  |z| ≤ 1.5 or 20 weekdays; one position a pair; direction oriented by USD role. After a stop there is no new trade until the
  no-stop exit, so **every width trades the same entries** and widths are compared trade by trade.
- **Knowable when:** z on day t uses only prints already published on t: GS2 for month M from the 4th of month M+1 (measured
  lag about 32 days), foreign rates 45 days after the 1st of their month (measured median 42). Once published, prints are placed
  at the engine's own dates, as the live plan does. Checked: z for 2026-12-28 equals the live plan's to 3 decimals on 5 of 5 pairs.
- **Entry and exit price:** open of the 14:00 UTC bar (the plan refreshes at 13:05).
- **Stop:** w × sigma from entry. Sigma = SD of the last 20 New York close-to-close returns, completed before the entry day. It stands
  in for the journal's forecast sigma, which has no 21-year history. A stop fills at its price, or at the bar's open on a gap.
  Highs and lows are OANDA's own hourly mids.
- **Outcome:** net % return per trade, equal notional, cost 0.02% round trip.
- **Widths:** 0.6 (base), 1, 1.5, 2, 3, 4, 6, none.
- **Control:** the same trades (pair, direction, length) moved by a common random number of weekdays, 400 shifts.
- **Halves:** entries before 2016, and from 2016.
- Trades still open at the cut are dropped and counted.

## 4. Hypotheses, expectation first

| # | Question | Expectation |
|---|---|---|
| a | Mean(width w) − mean(0.6), for w = 1, 2, 3, 4 | No clear difference. With no drift in the entries, stop width moves variance and not the mean |
| b | Mean net return at each scored width above 0 | No |

**THE GATE**, for a width to pass, all of:
1. difference to 0.6 sigma above 0, Holm-adjusted p < 0.05 over the 4 scored widths;
2. its own mean net return above 0, 95% interval excluding 0;
3. difference above 0 in both halves;
4. its mean net return at or above the 95th percentile of its shifted-date controls;
5. gates 1 and 2 keep their sign at double cost and with foreign rates known 16 days later (the slow tail of the lag).

**Null / underpowered:** a width that fails is `NULL` only if the 95% interval of its difference excludes the pass bar, +0.10% a trade.
Otherwise `UNDERPOWERED`. The study's word: `VALIDATED` if any width passes, `NULL` if all four are null, else `UNDERPOWERED`.

**THE MIRROR:** not applicable to a stop width. The same stops on reversed directions are reported.

**Pipeline check:** with GS2 treated as known 2 days into its month (the old fault) and no stop, the engine should show the old
result (clearly positive, about 60% wins from 2015). If it does not, the engine is wrong and nothing is read.

## 5. Power

From 400 shifted-date control runs: 167 planned trades (EURUSD 31, GBPUSD 19, USDJPY 6, AUDUSD 50, USDCAD 37, USDCHF 24), 2 open at the cut,
median hold 14 weekdays. MDE at 80% power, alpha 0.05/4.

| Width − 0.6 | SE | MDE, % a trade | Pass bar | |
|---|---|---|---|---|
| 1 | 0.066 | 0.22 | 0.10 | UNDERPOWERED |
| 2 | 0.112 | 0.38 | 0.10 | UNDERPOWERED |
| 3 | 0.134 | 0.45 | 0.10 | UNDERPOWERED |
| 4 | 0.148 | 0.50 | 0.10 | UNDERPOWERED |

**Underpowered by design, and run anyway.** Hourly prices start in 2005 and there are about 8 trades a year, so no longer sample
exists. It can find a large gain, or rule out one; it cannot rank neighbouring widths. No width is to be picked for its rank.

## 6. Multiplicity

Four scored cells, Holm. Everything else (1.5, 6, none, pairs, halves, win rate, drawdown, financing) is descriptive.

## 7. What this does NOT test

Whether the entry signal works; the journal's own forecast sigma; targets or trailing stops; position sizing by stop distance
(return divided by stop distance is shown, descriptive). Overnight financing is left out of the scored number and shown as a sensitivity.

## 8. What each verdict changes

- **Validated:** propose that width for the journal as Amendment 2, owner's decision, with a forward record.
- **Null:** the journal keeps its stop; the page says width makes no difference that matters.
- **Underpowered:** the journal keeps its stop unless the owner prefers otherwise on practical grounds; no width is called better.

## Amendments

### A1: 2026-12-28, POST-HOC (results seen)
Two descriptive checks, neither can promote a width.
1. **Foreign prints 3 to 16 days later than assumed.** The registered 16-day check left 10 trades and carries no information, so
   gate 5 is not evidence for any width. The independent audit found that most entries are triggered by the foreign print itself.
2. **Prints enter the window on their publication day**, not back-dated to the start of the month as the live plan does. This gives
   about four times as many trades from the same rule, and asks the stop question on them.

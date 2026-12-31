# Portfolio protection: the three-ledger approach (parked)

**Parked 2026-12-23 by the owner: "store to approach if we ever get good enough to build things ... I want to approach it like a pro would
for protection".** Nothing here is built, claimed or scheduled. Start from this file when the entry gate in section 1 is met.

Source: C.OG, `education/cog-snippets.md` entry 21. His words are the three ledgers, the reconciliation within a small error term, and
monitoring signal decay and expected distributions. Everything else here is ours.

**What it is for.** It protects the account and shows whether a system earns what its test said it would. It creates no edge: a losing system,
perfectly reconciled, still loses.

## 1. When to start (all of these)

1. At least one system of our own is VALIDATED after costs (`validation-checklist` skill), not just built.
2. It has a forward record on paper, from before any real money, that stays inside the range its test expected.
3. The owner says go. Real-money code is never started from this file alone.

Step 1 in section 6 is the exception: it is paper only and useful before then.

## 2. The three ledgers

| Ledger | Written by | Says | Never |
|---|---|---|---|
| **Expected** | the system's engine, from the rules and the data | what should have happened, with expected costs | reads the broker |
| **Executor** | the code that sends orders, as it sends them | what we tried: every order, amend, cancel, reject, skip and its reason | is edited afterwards |
| **Broker** | the broker's own account history | what happened: fills, commission, swap, balance | is derived from our own code |

They are only worth having if they are independent. If one is filled in from another, they will always agree and catch nothing.

One id ties a trade together in all three: system, signal and order. The Signal Copier already does this with `SC[<msg>-<n>]` in the MT5 order comment.

Each row carries: id, system, rule version, instrument, side, size, intended and actual price and time (UTC), stop, target, commission, spread
cost, swap, P&L in account currency and in R, and status.

## 3. What each disagreement means

| Disagreement | Usual cause |
|---|---|
| Expected has it, executor does not | missed signal, bot down, stale data, a safety check blocked it |
| Executor has it, expected does not | a code bug, or live data that differs from the test's data |
| Executor has it, broker does not | reject, never filled, lost connection |
| Broker has it, executor does not | manual trade, duplicate order, wrong account. **The most serious: stop first, explain later** |
| All three have it, prices differ | slippage or spread |
| All three have it, P&L differs | commission, swap, contract size, currency conversion, broker clock offset |

Tolerances are set per instrument from measured spread and slippage, and written down before the first live trade. Quantity and side have no
tolerance: they match or they are a break. Differences within tolerance are still added up, because a small cost error on every trade is a real one.

## 4. The protection around it

Each layer works even if the one above it fails.

1. **Per trade:** the stop is held at the broker from the moment of entry, so a crashed bot still has one.
2. **Per system:** a size cap, a daily loss limit, and no entry on stale data or an abnormal spread.
3. **Whole book:** total open risk, exposure per currency (three dollar trades are one bet), and drawdown limits across all systems together.
4. **Reconciliation:** positions checked often while trading, the full three ledgers once a day. An unexplained break stops new entries until a person clears it.
5. **Kill switch:** one action that cancels orders and closes positions, reachable from a phone, tested on demo on a schedule.
6. **Outside watcher:** something not running on the trading machine that alerts when the bot goes quiet.

## 5. Decay: is the system still the one we tested?

- The expected distribution is frozen before going live, from the out-of-sample test after costs: expectancy, win rate, trades per week,
  losing-run length, drawdown. Drawdown ranges come from block resampling, because losses can cluster (snippet 19).
- Live results are read against that range on a fixed schedule, not whenever a loss hurts.
- The actions are written in advance: inside the range, carry on; outside the warning level, cut size; outside the stop level, switch off and
  review. Limits are never loosened during a drawdown.
- Split the gap before blaming the signal. Expected against broker is an execution problem; expected against the test is decay. They need opposite fixes.
- Small samples say little. State the number of trades and how many would be needed to tell decay from bad luck.

## 6. Build order

| Step | What | Money at risk | Passes when |
|---|---|---|---|
| 1 | One expected-ledger format, written by the paper records and the swing book | none | two systems write it and their existing totals are unchanged |
| 2 | Expected ranges and the decay read on that format | none | a planted decay in simulated trades is caught, and a healthy simulated system is not flagged too often |
| 3 | Executor ledger and broker import on a **demo** account | none | faults injected on purpose (missed, duplicate, partial, rejected, manual trade) are all caught |
| 4 | Book-level limits and the kill switch, on demo | none | every limit and the switch fire in a drill |
| 5 | One system live at the smallest size | smallest possible | a pre-set number of trades with no unexplained break |
| 6 | Increase size, then add a second system | stepped | each step has its own written pass rule |

Hard cases to test at step 3: partial fills, requotes, weekend gaps through a stop, swap on the triple day, clock changes and broker server time,
futures roll, a restart with positions open, the same signal delivered twice.

## 7. What the repo already has (read 2026-12-23)

| Piece | Where | Covers | Missing |
|---|---|---|---|
| Signal Copier reconciliation | `js/signalCopierRecon.js` | broker trades joined to signals by id, slippage in R, and the bot's decision log used to explain misses | closed trades only, one bot; realised P&L is summed but not tied to the account balance; no tolerance or alert |
| Decision log | `SignalCopier/signal_copier.py` | the start of an executor ledger: entered, filled, cancelled, closed, skipped with reasons | keeps the newest 50,000 events, so not a permanent record |
| Risk guard | `pylego/risk_guard.py` | daily and monthly drawdown lockout, per-pair cooldown | blocks new entries; does not close open trades; per bot, not across a book |
| Kill switch | `SignalCopier/signal_copier.py` | a dashboard flag that stops new entries | does not cancel resting orders or close positions |
| Drawdown throttle | `pylego/drawdown_throttle.py` | cuts size in a drawdown | per bot |
| Forward records | `js/forwardTrackEngine.js`, `js/paperRecordCore.js` | live expectancy after the research was finished | each has its own format |
| Futures risk rails and go-live gates | `plans/archive/NINJATRADER_AUTOMATION_PROPOSAL.md` | broker-side bracket, loss limits, kill switch, four gates | a proposal, one account |

The Signal Copier is live and trades: nothing here changes it without the owner's explicit go.

## 8. For the owner to decide when it starts

1. Which account and broker first, and whether a prop firm's rules set the limits.
2. The loss limits: per trade, per day, per month, whole book.
3. Whether an unexplained break only stops new entries, or also closes what is open.
4. Who or what clears a break.

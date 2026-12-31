# macro-bias-forward: does the morning's macro lean say anything about where price goes, after costs?

**Pre-registered 2026-12-30, before the first lean was frozen (first possible: 31 Dec 2026, 08:00 London).**

| | |
|---|---|
| ID / ledger id | `macro-bias-forward` (two scored cells: `-day`, `-5s`) |
| Branch | `main` |
| Register row | `plans/RESEARCH_REGISTER.md` -> `macro-bias-forward` |
| Data | forward only: the first weekday 08:00 London read that carries a lean, onwards |
| Seed | `20261230` |
| Uncertainty | circular block bootstrap over scored mornings, block 5, B 4000 |
| Scripts / outputs | `js/core/macroBias.js` (the rule), `js/core/shownCalls.js` (the scorer, unchanged), `/api/core/macro-bias/record`; KV `asset_bias_rev_<date>_0800` field `macro` |

## 1. The claim, and what is expected

The owner asked for a daily macro bias as **a description to weigh, not a signal**. This record exists so the page can say honestly whether the lean
has been worth anything. Expected reading: no edge. 46 related tests on file (23 null, 13 underpowered, 4 validated, 6 context) found no proven edge in
macro facts agreeing; `yield-gap-shock-bidask` is underpowered at +0.005 a call.

## 2. The rule, frozen as `macro-bias-1`

13 markets: the seven dollar pairs, gold, S&P 500, Nasdaq, DAX, FTSE 100, WTI. Each KIND of fact has one vote (the sign of its total):

- **Currency pairs:** rates (the pair's 2-year gap: 20 sessions, 5bp or more; 5 sessions, 3bp or more; opposite signs cancel; rate futures a year out where a
  yield is not current), data (each side's last surprise under a week old, 0.5 z or more), mood (risk-on: AUD, NZD up; JPY, CHF down; reversed for risk-off),
  commodity (Brent for CAD, copper for AUD, 1% or more on the day).
- **Other markets:** home 2-year yield over 20 sessions (5bp or more), the dollar over the week (0.4 typical moves or more), risk mood (credit spread over 20 days, 5bp or more, for
  US indices; the risk word for the rest). A driver votes only with a 63-session correlation of 0.25 or more, in the direction of that link.
- Up or down = more votes one way. Mixed = votes cancel. None = no vote. Today's bond-future moves are shown on the page and have no vote.

Any change to this, or to a fact it reads, is a new version and the count restarts.

## 3. Scoring

Exactly `forge/SHOWN_CALL_FORWARD_PREREG.md` sections 3 and 4, with a lean up in place of LONG and a lean down in place of SHORT: frozen at 08:00 London with bid and ask,
same day to 21:00 and five sessions on, spread and financing paid, in usual day's moves; the morning's mean is the sample; benchmarks are no position and always long.
Nothing but counts before 60 scored mornings; at 60 only "losing" may be said; the verdict is at 250 or on 2028-06-30, 97.5% per horizon.

**Power:** the seven pairs share the dollar, so a morning is 2 to 5 independent bets. At 250 mornings the same-day cell can find about 0.1 of a usual day's move, the five-session
cell only 0.4 to 0.6. The likely final reading is UNDERPOWERED or NULL. It is mainly a check for harm.

**Descriptive only:** clear leans against slight ones, by market, by how much macro drives the market, win rate.

**Not tested:** the crowding note (`positioning-into-release-direction`, small), whether the owner trades better with the page than without it.

**QA exemption:** MISALIGNED - a forward record: every session is after the 2026-08-21 lockbox cut on purpose.

## Amendments

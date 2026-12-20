# Passing prop firm challenges is easy (Monte Carlo sizing + account rotation, live)

| | |
|---|---|
| Lane / source | technical / matfinog |
| Speaker(s) | MC = Matteo Conti (MatFinOg; sells "The Institutional Protocol" community, whose software "the bridge" is used here) |
| URL | https://www.youtube.com/watch?v=Ipyf-0HYVUg |
| ReelScribe id | j57e27caat6cjf40r39gkchs918med9j · 21:09 |
| Recorded | unknown (channel started 2025-05; refers to 2026 results, so 2026) |
| Processed | 2026-12-20 |

## Lesson
MC's prop process in four steps: (1) run each strategy over history, (2) export the trade list, (3) feed the trades to
a Monte Carlo tool with the firm's rules to get pass probability and the size that maximises it, (4) go live,
automated, and never deviate. He runs three NQ strategies together (Vol Break 5 micros, Overnight Bias 5, VWAP ADX
10) on Apex 50k end-of-day-drawdown accounts, because one strategy alone can sit in a bad regime and fail challenge
after challenge. A day-level rule spreads risk across accounts: once an account hits the $1,000 intraday loss cap, the
next trade that day goes to a second account. On camera, over 3 days and 2 accounts, one account passes. He then
quotes a 5-year replay of farming Apex: $133k in fees for $736k extracted. The process is sound in shape and matches
what we built; the numbers are a sales demo: no zero-edge benchmark, one live run, and a replay of an idealised loop.

## Approach
- **Question**: the size and strategy mix that maximise P(pass) per fee, not the size that maximises return.
- **Evidence**: historical trades, Monte Carlo on the firm's rules (Apex EOD drawdown, 50k, $100 fee); "out of sample"
  set as trades after 2023-01-01. Pass rate of the 3-strategy mix ~39%; Vol Break alone at 13 micros "over around 50%"
  (as transcribed; this contradicts choosing the mix, see claim 3).
- **Kill rule**: only run strategies "not in a drawdown phase" (health gate, detailed in the 500k-session note).
- **Habit**: automate execution on a VPS; accept that "the vast majority of challenges will fail for drawdown"; hold
  several challenges so the system runs continuously; rotate to account 2 after a $1,000 day loss; cap a winner
  manually at the $3,000 needed to pass (moved the take profit to ~$3,000 on 5 micros).
- **Diversification claim**: three strategies "uncorrelated across the three of them" give steadier passing than one.
  No correlation figure is shown.

## Numbers
| Item | Value | Status |
|---|---|---|
| Strategy mix and size | Vol Break 5, Overnight Bias 5, VWAP ADX 10 (micros), NQ | MC tool output |
| Pass rate, mix | ~39% (he also says "a 60% probability of failing") | MC sim, no zero-edge twin shown |
| Cost per funded account | "$376" at $100/challenge | does not reconcile: $100 / 0.39 = $256; may include an activation fee (not said) |
| Live run | day 1 +$1,575 (Overnight Bias short after CPI); day 2 +$725 −$750 = −$25; day 3 account 1 hits −$1,000, rotation to account 2, Overnight Bias short to ~+$3,000 → pass | n = 1 run, 3 days |
| Farm replay, 2026 only | $19k fees → $121k extracted | hypothetical replay, payout rules not stated |
| Farm replay, 5 years | $133k fees → $736k extracted | hypothetical; includes pre-2023 trades he labels in-sample |

## Claims
| # | Claim (speaker) | Type | On file? |
|---|---|---|---|
| 1 | Monte Carlo on the trade list with the firm's rules gives the pass-maximising size (MC) | method | ON FILE: our replica does this (`overnight-hold-toolkit`, `portfolio-book-prop`, `prop-all-systems`, all CONTEXT; `scripts/overnight-hold-toolkit/toolkit.py`) |
| 2 | 39% pass for the 3-strategy mix is good (cost per funded $376) (MC) | trading | PARTLY: lesson #28 / our studies: a zero-edge copy of the same trades already passes ~17–33% depending on firm and size (`overnight-hold-toolkit` 21–24%; `portfolio-book-prop` 15–16%; `prop-all-systems` twins 17–27%). 39% has no meaning until set against that twin. Apex EOD rules are not in our replica (we have FTMO 2-step and Goat) |
| 3 | Three uncorrelated strategies pass more consistently than one (MC) | method | PARTLY: lesson #7 (diversification judged in stress) and `portfolio-construction` Q1. His own tool reportedly gives Vol Break alone ~50% > 39% for the mix, so on his numbers the mix lowers the pass rate and his case is consistency, not rate. Untested for these strategies |
| 4 | After a $1,000 day loss, put the next trade on another account (MC) | method | UNTESTED. Lesson #29 (several accounts on one system are one bet) applies directly: rotation moves the daily-loss breach to a fresh account, it does not change the trades' EV. It raises P(at least one pass) per day of trading and also the fees at risk |
| 5 | End-of-day drawdown is statistically better than intraday drawdown (MC) | mechanism | PARTLY: `overnight-hold-toolkit` and `portfolio-book-prop` run the daily limit on intraday equity and find it binding at 2× size; an EOD trailing rule is looser by construction. Not tested as EOD vs intraday under the same trades |
| 6 | Strategies "not in a drawdown phase" should be the ones run in a challenge (MC) | method | PARTLY: `js/systemReview.js` has a causal equity-curve filter (last k = 10/20/50 trades mean R > 0), built, no banked verdict. No study of a drawdown gate inside a prop simulation |
| 7 | Overnight Bias: after a weak release (CPI) "there is the tendency of a continuation" (MC) | trading | PARTLY: `daily-bias` Q2 (after a tier-1 US release, which way and how long) is a card, not a result; see the overnight-drift sibling note for the rule itself |
| 8 | $133k fees → $736k over 5 years by farming Apex (MC) | trading | UNTESTED, and not a result in our sense: replay of an idealised loop, no zero-edge twin, firm payout rules change over time, sales context |

## What we could learn
- **Trade list → firm rules → Monte Carlo → size** → ALREADY DO (prop replica). Independent confirmation of the setup.
- **Read the pass rate against the zero-edge copy** → MC does not, and his tool does not show it. Our lesson #28 is
  ALREADY DO in studies, DON'T DO in third-party tools. **Repeat** (second creator tool with no baseline after C.OG's
  EV modeler).
- **Account rotation after the day-loss cap** → lesson #29 repeat. A new angle: the rotation is a sizing rule across
  accounts and should be simulated as such (one trade stream, N accounts, the routing rule inside the simulation).
- **Never deviate from the plan, automate** → ALREADY DO (bots, signal copier, "the gatherers never decide"). Note MC
  himself deviates on camera: he moves the take profit to ~$3,000 to lock the pass. That is a rule the simulation did
  not contain (lesson: the live rules and the simulated rules must be one file; `prop-ev` Q4).
- **"Out of sample after 2023-01-01" set by a date field in the tool** → ALREADY DO better (lockbox, prereg). His OOS
  label covers the sizing sim, but the strategies were chosen knowing they are "not in a drawdown phase": the choice
  is made on recent results, so the sim is not out of sample for the selection.

## Research ideas
- **Account rotation after the day-loss cap vs one account.** Variable: P(pass), fees spent, P(all fees lost) for one
  stream of trades routed by the rule "after the day-loss cap, next trade to account k+1" vs one account, N = 1, 2, 3 ·
  condition: firm rule set (FTMO 2-step, Goat, an Apex-style EOD trailing drawdown if we add it) · horizons: 30, 60,
  120 trading days · noise threshold: MC error ±0.7pp at 5,000 paths plus edge-CI band · benchmark: the zero-edge twin
  under the same routing · what it changes: if the gain over one account is the same for the twin, rotation is a
  structure effect (buying more lottery tickets), not a reason to rotate. Fits `prop-ev.md` as an extension of Q3.
- **EOD vs intraday drawdown rule, same trades.** Replica with an EOD trailing-drawdown mode, run on `prop-all-systems`
  streams · benchmark: zero-edge twin · changes which firm type our systems should be bought at. Fits `prop-ev.md`
  (new Q). Not carded (shared file).

## Routes
- Method → lessons #28 and #29 get a second citation (MatFinOg); proposed skill edit: research-protocol's prop section
  should require the twin and the routing rule inside the simulation (2+ sources now).
- Test → two `prop-ev` candidates above.
- Reasoning → how a systematic trader runs a challenge (automate, rotate, accept failures as the base case).
- Nothing new for the core sizing tool: our replica already does what "the bridge" does, with the baseline.

## Quotes
- "Note that the vast majority of the challenges will fail for drawdown, and that's completely fine. This is the rule of the game." (MC)
- "If we hit the intraday maximum loss of $1,000 for a single account, we will have the following trade in the second account." (MC)
- "Statistically it's better to take end of day drawdown rather than intraday drawdown." (MC)
- "Over the past 5 years ... we would have spent $133,000 to extract $736,000." (MC)

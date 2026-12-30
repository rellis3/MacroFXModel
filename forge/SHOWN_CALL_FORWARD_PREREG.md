# shown-call-forward: are the calls the Desk Terminal shows each morning any good, after costs?

**Pre-registered 2026-12-30, before any outcome was computed and before any scoring code was written.**

| | |
|---|---|
| ID / ledger id | `shown-call-forward` (two scored cells: `-day`, `-5s`) |
| Branch | `fixwave13` |
| Register row | `plans/RESEARCH_REGISTER.md` -> `shown-call-forward` |
| Data | forward only: the first weekday 08:00 London read that carries the shown calls, onwards. Nothing before it is ever counted |
| Seed | `20261230` |
| Uncertainty | circular block bootstrap over scored mornings, block 5 mornings, B 4000 |
| Scripts / outputs | `js/core/shownCalls.js` (pure scorer), `/api/core/bias-call/record`; KV `asset_bias_rev_<date>_0800` and `_2100` (write-once) |
| Harness | own scorer: the record is served live |

## 1. The claim

The long and short calls shown on the Desk Terminal at 08:00 London (core `bias-call`, engine swing book) make money after the real
spread and financing, and more than being long the same markets on the same mornings.

## 2. Why this is not already settled

- `swing-book-net-bench` [underpowered]: the same engine replayed over 2023-26 after costs: FX -0.059 day-sizes a trade
  [-0.247, +0.181]; metals, energy and indices beat neither a long hold nor a coin-flip side. A replay, on an earlier version.
- `yield-gap-shock-bidask` [underpowered]: its one validated input, at real quotes: +0.005 a call.
- `bias-engine-backtest`, `swing-blend-test2-improves`: other weightings, no gain.

Records that already run, and what each lacks for this question:

| Record | What it scores | Lacks |
|---|---|---|
| asset-bias record (6 days) | the midnight BIAS label, to each read and the close | the call itself, costs, any horizon past the day |
| swing book's own trades (32 closed, 13 open) | the same calls, one trade a market from the midnight mid price to its own stop or hold | costs, the price a reader saw, repeated mornings, no-call days, a minimum count |
| evening letter's marks | the published calls 08:00 to 21:00 | costs, a running total |
| desk swing track (231 trades), desk score | the desk run's OWN calls, off the screens since 2026-12-22 | not the shown call |

So the asset-bias read is EXTENDED (the call, both quotes and the financing rates go into the 08:00 and 21:00 reads it already
writes). No second store of calls is started.

## 3. Definitions, frozen

- **Freeze:** the asset-bias 08:00 London read, weekdays, written once between 08:00 and 08:25. It stores for every desk market what
  core `bias-call` answers at that moment: LONG, SHORT, FLAT or NO VIEW, the evidence tag, the watch-only mark. 08:00 because it is the
  London open, the desk's own scoring already starts there, spreads are normal, and the call a reader sees at 07:30 is the same one (it
  is built from data dated before today). A read that is missed, or where `bias-call` did not answer, is "not recorded": never filled in later.
- **Price:** the OANDA bid and ask in that read. Usable only if the quote is tradeable and under 30 minutes old. A market missing from
  the quote feed uses the bid and ask close of its latest 5-minute bar, under 30 minutes old.
- **Horizon 1, same day:** entry 08:00, exit the 21:00 London read of the same day.
- **Horizon 2, five sessions:** entry 08:00, exit the 08:00 read five weekdays later; if that market has no usable quote then, the next
  weekday's read, at most two weekdays later; otherwise the call is "not marked" and counted as such. Five because it is the longest
  hold the engine uses on a call it now makes (3 for the yield-gap rule, 5 for the rest).
- **Costs:** a long buys the ask and sells the bid; a short the reverse. Financing: the OANDA rate for that side stored in the entry
  read x calendar nights / 365, credit or debit; with no stored rate, a charge of 3% a year. No commission (the account has none).
- **Unit:** net return / the market's daily sigma in the read (20-day standard deviation, set at midnight). Called "a usual day's move".
  Percent is shown beside it.
- **Every shown LONG and SHORT counts**, watch-only included (a reader sees them), each with the same weight. The split by evidence tag
  and watch-only is descriptive.
- **The day is the sample.** A morning's score is the mean over its calls. Mornings with no call have no score and are counted and shown.
- **Benchmarks:** no position (zero, by definition after costs), and always long: the same markets, mornings, quotes and financing, long.
- **Version rule:** if the engine's version changes, the count restarts and the earlier stretch is kept, labelled with its version.

## 4. Hypotheses

- **THE GATE:** mean morning score after costs above zero.
- **THE MIRROR:** the same score minus always-long on the same mornings, above zero.

**When it is read.** Nothing but counts before 60 scored mornings: the page says "too few to judge".

| Look | On | May say |
|---|---|---|
| 1 | the first 60 scored mornings | only "losing after costs", if the 99% interval lies wholly below zero. Otherwise "no verdict yet" |
| 2, final | the first 250 scored mornings, or those held on 2028-06-30 if fewer | the verdict below, at 97.5% per horizon |

- **Good (VALIDATED):** gate and mirror intervals both wholly above zero.
- **Bad (NULL):** the gate interval's top is under +0.05 of a usual day's move (the "useful" bar of `swing-book-net-bench`). If it is
  wholly below zero the page says "lost money after costs".
- **Cannot tell (UNDERPOWERED):** anything else, including a pass on the gate without the mirror.

The running average is printed from the first scored morning with its count and no interval, and is never called good or bad.

## 5. Power

Control sample only (24 markets, 2023-01 to 2026-08, random markets and random sides, none of the engine's calls; 60 draws).
Smallest true effect findable with 80% power at 97.5%, in usual day's moves a call:

| Independent bets a morning | same day, 60 | same day, 250 | five sessions, 60 | five sessions, 250 |
|---|---|---|---|---|
| 2 | 0.24 | 0.12 | 1.22 | 0.60 |
| 5 | 0.16 | 0.08 | 0.77 | 0.38 |

The engine's calls usually share one or two currencies, so 2 to 5 is the honest range. The best cost-paid estimate for its one validated
rule is near zero, and it claims at most about 0.1. **So the five-session cell can only confirm a very large edge; its likely reading is
UNDERPOWERED. This record is mainly a check for harm, and the page says so.** The same-day cell can find about 0.1.

## 6. Multiplicity

Two scored cells, Bonferroni (97.5% each). Everything else (by market, tag, side, percent, win rate) is descriptive.

## 7. What this does NOT test

The engine's own stop and hold; the size of a position; the desk's commentary; the day card, macro outlook or signal journal; whether a
call is a good reason to trade. A win rate alone says nothing without the size of wins and losses.

**QA exemption:** MISALIGNED - a forward record: every session is after the 2026-08-21 lockbox cut on purpose.

## 8. What each verdict changes

- **Good:** ledger entry; the page may say the calls made money after costs over that stretch, with the numbers.
- **Bad:** ledger entry; the page says so above the calls. Turning anything off is the owner's decision.
- **Cannot tell:** ledger entry; the page keeps "no measured edge".

## Amendments

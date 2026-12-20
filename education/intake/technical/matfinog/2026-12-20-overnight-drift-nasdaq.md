# This Market Anomaly Pays While You Sleep (The Fed Proved It)

| | |
|---|---|
| Lane / source | technical / matfinog |
| Speaker(s) | MC = Matteo Conti (MatFinOg). Says: 7 years a bank market maker (EUR 30M+ P&L), now runs a hedge fund that automates all its strategies. Sells a paid community ("The Institutional Protocol"); the video ends in a sales pitch. Credentials unverified. |
| URL | https://www.youtube.com/watch?v=ueVIjmC9glg |
| ReelScribe id | j573pjdytesy14qer99tccbkqn8mfex2 · 20:08 |
| Recorded | unknown (channel started 2025-05; data run to 2026) |
| Processed | 2026-12-20 |

## Lesson
Most of the Nasdaq's return over the last decade came while the cash market was closed (the "overnight anomaly",
Cooper, Cliff & Gulen 2008). MC takes the mechanism from the NY Fed's *The Overnight Drift* (Boyarchenko, Larsen &
Whelan, Staff Report 917): dealers absorb client selling during the US session, want a discount to warehouse it
overnight, and unwind when liquidity returns around the European open. The mechanism makes two predictions: the drift
sits near the European open, and it is stronger after a red cash session. He builds three NQ rules and keeps the one
the mechanism points to: long at the 17:00 CT reopen only after a red cash session (09:30-16:00 ET), flat at 03:00 CT
(09:00 UK). The method point is the one worth keeping: **derive the condition from the mechanism before the data**, then
check it removed nights without removing profit.

## Approach
- **Question**: which window and which condition carry the overnight return, framed from the mechanism (who holds risk,
  when they can unload it), not from a parameter sweep.
- **Evidence**: NQ futures, 24-hour data, one contract, commission and slippage included (amounts not stated). Three versions:
  1. Overnight range breakout (17:00-18:00 ET range, break in the first hour, stop at range, 1:1 target, flat at 03:00 CT), 2021 on: 521 trades, 53% win, PF 1.27, +$57k net.
  2. Calendar hold (long 17:00 CT -> 03:00 CT every night): 1,424 trades, +$141k net, avg < $100 per trade. Years 2021-23 together only ~+$7k; nearly all profit 2024-26.
  3. Calendar hold after a red cash session only: 628 trades, +$137k net, PF 1.39, 58% win, avg $218 per trade. Years: 2021 +23%, 2022 +10%, 2023 +11%, 2024 +2.7% (worst; melt-up with few red days); "six positive years".
- **Kill rule**: none stated. He names the trade-off (gives up melt-up nights to own bear-market nights) but no pass/fail bar.
- **Habit**: read the paper for the mechanism, write down its testable predictions, test the prediction rather than tune.

**What these numbers are and are not.** All in-sample (2021-2026), no hold-out, no confidence interval, no placebo
(green-day nights or shifted windows), dollar P&L on one fixed contract while NQ roughly doubled (later years weigh
more in dollars by construction; that alone pushes "most profit in 2024-26"). The red-day filter was chosen from the
paper before looking, which is the right order, so it is one pre-specified variant, not a mined one. Arithmetic he did
not show: if 628 red-day nights made $137k of the $141k, the other ~796 nights made about $4k, i.e. ~zero. That is
the strong claim inside the video, and it is checkable. His first prediction (drift concentrated 01:00-03:00 CT) was
stated and **never tested**: every version exits at 03:00.

## Claims
| # | Claim (speaker) | Type | On file? |
|---|---|---|---|
| 1 | "around 70% of NASDAQ returns over the past decade came while the market was closed" (MC) | mechanism | PARTLY ON FILE: `overnight-hold-nq` UNDERPOWERED (20:00->14:30 UK, net +0.034%/trade [+0.001, +0.066], decaying, 2025 -4.6%); `overnight-hold-gold` descriptive gross: gold +212% overnight vs +13% daytime. Different window (ours runs to 14:30 UK, through the European morning) |
| 2 | Dealer-inventory mechanism (NY Fed SR 917): drift is paid for warehousing end-of-day selling, released at the European open (MC) | mechanism | PARTLY ON FILE: named as one account in `forge/OVERNIGHT_VOL_REGIME_PREREG.md`; its vol-level prediction tested in `overnight-vol-regime-nq` UNDERPOWERED (flat across RV20 quartiles). Signed prior-session conditioning not tested |
| 3 | Drift is stronger after a red cash session; red-day filter keeps >90% of net profit on <half the nights (MC) | trading | UNTESTED on our data. Queued as experiment 2 of 3 (`overnight-prior-session`) in `forge/OVERNIGHT_VOL_REGIME_PREREG.md:28`, never registered or run |
| 4 | Drift concentrates 01:00-03:00 CT (07:00-09:00 UK) (MC) | mechanism | UNTESTED (by him too). Our window 20:00->14:30 UK has never been split into segments |
| 5 | The overnight range breakout makes +$57k, "a real strategy... tradable" (MC) | trading | PARTLY: `gold-night-range-breakout` NULL (gold, different box). No NQ test. His own later step shows the breakout adds nothing over the calendar hold |
| 6 | 2022 bear market happened in cash hours; the red-day overnight still made ~10% (MC) | mechanism | UNTESTED; consistent with `overnight-vol-regime-nq` (risk-adjusted overnight return flat across vol regimes) |
| 7 | First-hour reversal after a high open (Cooper et al. 2008, mentioned as an aside) (MC) | mechanism | PARTLY: `close-window-momentum` NULL covers first half hour -> last half hour, not the open reversal |

## What we could learn
- **Derive the conditioning variable from the mechanism's prediction before looking.** ALREADY DO in principle
  (research-director question style; method lesson #4 "name the edge source"). His example is a clean template:
  mechanism -> two predictions -> test each. REPEAT of #4.
- **Compare a filtered rule to the unfiltered one by average trade and by what the dropped trades earned.** ALREADY DO
  partly (mirror/placebo arms). The "dropped nights earned ~0" read is sharper than comparing totals; worth stating in
  the card.
- **Dollar P&L on a fixed contract across a doubling index** distorts the year split. ALREADY DO (we score % of open / sigma, data-rules item 3).
- **No hold-out, no interval, no placebo.** DO WORSE on his side, not ours; our prereg would add green-day mirror and shifted windows.
- **State a prediction you never test** (01:00-03:00 CT): a counter-example; our prereg names every cell before running.

## Research ideas
- **Card (for the research-director agenda `daily-bias.md`, Part 4 intake; this note does not edit it): overnight segments and the prior cash session.**
  Variable: signed NQ (and gold) return per segment, 20:00-23:00, 23:00-07:00, 07:00-09:00, 09:00-14:30 UK, in sigma
  units. Condition: sign (and z) of the prior 14:30-21:00 UK cash session; mirror = green-day nights.
  Horizons: each segment and the cumulative 23:00->09:00. Noise threshold: MDE from the banked 1,949 nights (~0.03%
  per night per arm); Holm over segments x condition. Benchmark: unconditional nights; same-width shifted windows;
  green-day mirror. Changes: whether the banked overnight hold should exit at 09:00 UK, and whether a prior-session
  condition goes into it. This is the queued `overnight-prior-session` experiment with MC's window added.

## Routes
- Test -> card above (`daily-bias.md` Part 4; extends queued `overnight-prior-session`).
- Knowledge -> `education/knowledge/microstructure.md`: dealer-inventory account of the overnight drift (proposed entry, not written here).
- Method -> repeat of lesson #4 (mechanism before data).

## Quotes
- "the market makes its money at night"
- "The entire strategy is in the calendar."
- "If you had started trading this in 2021, you would have quit long before this strategy started you paying"
- "You are giving up the melt up nights to own the bear markets nights."

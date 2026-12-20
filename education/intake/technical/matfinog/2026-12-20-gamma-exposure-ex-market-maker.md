# Gamma exposure from an Ex Market Maker

| | |
|---|---|
| Lane / source | technical / matfinog |
| Speaker(s) | MC = Matteo Conti (MatFinOg). Says: 7 years a bank market maker (EUR 30M+ P&L), now runs a hedge fund that automates every strategy; sells a paid community ("The Institutional Protocol"). Background unverified |
| URL | https://www.youtube.com/watch?v=bMs9PzQzrqM |
| ReelScribe id | j57dwd1c7g359tcb9bn49snhth8mf8mp · 15:52 |
| Recorded | unknown (channel started 2025-05; the data run to 2026-07-07, so on or after July 2026) |
| Processed | 2026-12-20 |

## Lesson
MC builds NDX 0DTE gamma levels himself (call wall, put wall, gamma flip, gamma-weighted centroid), one value per minute
from that minute's traded volume, 2023-04-03 to 2026-07-07 (820 sessions, RTH only), and tests the popular retail uses on
NQ futures with one fixed bet: enter, hold 15 minutes, no stop, no target, measured against plain long NQ over the same
bars. Being above or below the flip says nothing; fading the walls loses; every event at a level continues. The one rule
he keeps is **trade the moment price crosses the flip, in the direction of the cross**: first cross of a cluster only,
hold 50 minutes, then a 35-minute lockout. He reports +$80 per trade after $19 costs on about 1,500 trades. He also shows
that the 20 best trades are 90% of the profit, and says the result is a "research configuration", not a strategy.

**By our standards this is not a result yet.** It is all in-sample: the 50-minute hold and 35-minute lockout were picked
after he saw the decay curve. There is no placebo level, and the benchmark is wrong for a long/short rule. Our rough
arithmetic also puts the headline at t ≈ 2 or below (see Claims).

## Approach
- **Question**: does an event at a gamma level predict the next 15 minutes of NQ? Target: P&L per fixed bet. Benchmark:
  "zero intelligence", meaning long NQ in back-to-back 15-minute slices (+$4.71 per slice, the bull-market drift).
- **Evidence**: one "master signal" in MultiCharts, with the same exit for every arm "so the exit cannot flatter the
  entry". Results are split by side (long vs short), by halves (both positive, long and short each positive in each
  half) and by year (2023 negative). Costs are applied only to the final configuration ($19 a round trip).
- **Kill rule**: an arm that doesn't beat the drift baseline is "worthless". The final configuration is killed if the
  top 20 trades are removed, which he reads as "every signal must be taken, automate it or don't trade it".
- **Habit**: test the belief exactly as retail states it first, then its mirror (fade vs follow), then refine.

## Claims
Our t-values are rough estimates, not his. They assume a 15-minute NQ σ of about $1,000 and a 50-minute σ of about
$1,800 per contract, at 2023-26 prices.

| # | Claim (speaker) | Type | On file? |
|---|---|---|---|
| 1 | Long above / short below the flip: +$0.56 a trade over 18,800 trades, "purely a coin flip"; the market drifted up on both sides (+$2.90 above, +$6.87 below; the transcript says "$687") (MC) | trading | PARTLY ON FILE: on the CME monthly/quarterly book the gamma *regime* gives no trade rule (`gamma-regime-trades` NULL, interaction +0.06R [−0.30,+0.44]); the gamma sign carries range, not direction (`gex-range-es`, with IV absorbing most of it, `gex-range-iv` UNDERPOWERED). His is 0DTE, intraday and side-of-line: it agrees in direction (no information) |
| 2 | Trading the *cross* of the flip: +$33.22 over 3,400 trades at 15 minutes (7× the baseline); down crosses alone +$27, "shorts making money in an uptrend" (MC) | trading | PARTLY ON FILE: `gamma-regime-trades` Test B "zero-gamma break" (CME book, daily level, stop 0.25σ / target 1σ) −0.01R, n 61, NULL vs placebo levels +0.01; RESEARCH_BOOK Part 6 (daily flip crossings vs next-day \|return\|) NULL. **Differs**: a 0DTE book rebuilt each minute, minute-level crosses, a fixed hold, and about 4 crosses a day. Our estimate t ≈ 1.9, with no placebo level |
| 3 | Selling a call-wall touch: −$39.82 a trade; the long side is positive ("a milestone, not a ceiling": follow, don't fade) (MC) | trading | PARTLY ON FILE: walls don't hold on our books (`oi-profile-lines-s1` 48.7% vs placebo 48.5%; gold `oi-profile-gold-history-g1/g2` NULL). But **follow didn't work either** on our books: `oi-line-close-entry` follow −0.080R vs shifted lines −0.104R, NULL; `wall-dte-style-h3-fx` short-gamma follow −2.4pp, NULL. None of ours is 0DTE NDX; his has no placebo line |
| 4 | Put wall follow +$13.12, "positive but weak"; the 0DTE put book is thin, so the level jumps strikes all day (MC) | trading / mechanism | PARTLY ON FILE as for #3; the "thin 0DTE put book" point is UNTESTED (knowledge) |
| 5 | The centroid (gamma-weighted mean strike) hugs price; trading it like a flip gives +$3, below baseline. "Some services sell you this line and call it the gamma flip" (MC) | mechanism | UNTESTED as a line. It is in effect his placebo: a level that tracks price. Useful, see Research ideas |
| 6 | "Every event at a gamma level … was a continuation. Fading lost everywhere"; the snap-back is real but comes later (MC) | mechanism | PARTLY ON FILE: our line studies find neither hold nor break beats placebo lines (`oi-profile-lines-s1`, `oi-line-close-entry`). The "reversion comes later" part is not shown with numbers |
| 7 | The edge pays for about 50 minutes ("second plateau"); only the first cross of a cluster carries information; a 35-minute lockout nearly doubles it to $62 a trade (MC) | trading | UNTESTED. The lockout and hold were chosen on the same data |
| 8 | Final: cross, hold 50 minutes, 35-minute lockout: $99 gross, $80 after $19, $122k on one contract (~1,525 trades); positive in both halves and on both sides; 2023 negative; worst months were the panic months (MC) | trading | UNTESTED on 0DTE. Our estimate t ≈ 1.7 net, below the desk's \|t\| ≥ 3 bar, and in-sample |
| 9 | "Top 10 trades are 55% of the profit, top 20 are 90%; remove the 20 best out of 1,500 and after cost there is no strategy" (MC) | method | Not a lesson we hold as a written rule (see What we could learn) |

## What we could learn
- **One fixed bet, so the exit cannot flatter the entry** (MC): ALREADY DO. We score d at fixed horizons with no
  management (`tpo-ib-follow`, `orderflow-lead`), and lesson #27 says management isn't edge.
- **Benchmark = long the instrument over the same bars**: DISAGREE for two-sided rules. Drift is the right yardstick
  for a long-only rule. A long/short crossing rule should be read against **crossings of placebo lines** (shifted flip,
  a rolling-VWAP line that also tracks price) and its mirror, which is how `oi-profile-lines-s1` and `oi-line-close-entry`
  are scored. His side split (long and short both positive) is the right partial check and is ALREADY DO (mirror, halves).
- **Concentration: share of profit in the top-k trades, and the result with them removed** (MC): DO WORSE. We report
  halves, years and plateaus, but not top-k concentration as a standing line. We read it differently: if 20 of 1,500
  trades are 90% of the profit, the effective sample is small and the t-value is low. "Automate so you never miss one" is
  an operational answer to a statistical problem. First source: WATCH.
- **First event of a cluster plus a lockout** (MC): ALREADY DO (first touches in `oi-profile-lines-s1`,
  `oi-profile-gold-history`). His lockout length was chosen in-sample, and our rule fixes it in the prereg.
- **Retail belief first, then its mirror**: ALREADY DO (mirror arms).
- **Picking hold and lockout off the decay chart, then calling the result "the one that survived everything"**:
  a counter-example. We pre-register the horizon family and read a plateau (`research-protocol`, lockbox). He also
  ran many arms (4 level types × side/cross × fade/follow × horizons) with no multiple-testing count.
- **Costs only on the final arm**: DO NOT copy. We put costs on every arm (data-rules item 6).

## Research ideas
- **Card: 0DTE flip-cross continuation against placebo crosses** (for `gex-range.md`, new Q). Variable: the first NQ
  minute close across the NDX 0DTE gamma flip in a cluster, signed by direction. Condition: cross direction; flip
  distance from price; long vs short book. Horizons 5, 15, 30, 50, 90 min. Noise threshold: the same rule on placebo
  lines that also track price (flip shifted ±0.25/0.5σ; the centroid; a rolling 30-minute VWAP), with a session-block
  bootstrap. Benchmark: placebo-cross mean (not drift), plus the mirror. What it changes: if it beats the placebos, this
  is the first intraday direction role for dealer gamma on the desk; if not, it closes "trade the flip cross" on the
  0DTE book as well. **Data gate**: needs intraday 0DTE NDX/QQQ chains. The CME book can't do it (~5% of Nasdaq gamma, no
  0DTE). Check whether the Cboe capture (from 2026-10-19) has intraday snapshots; if not, get a quote for OPRA minute data.
  Power: at ~4 crosses a day, ~180 sessions give ~700 events, which is MDE-limited for a $30 effect.

## Routes
- Test → `gex-range.md` card (0DTE flip cross vs placebo crosses), data-gated.
- Method → `RESEARCH_METHOD_LESSONS.md`: top-k concentration (new, WATCH); drift benchmark for a long/short rule (Disagree row).
- Knowledge → `education/knowledge/microstructure.md`: the 0DTE level geometry (centroid hugs price, put wall jumps, flip crosses in clusters), MC claim, in-sample.
- Nothing new on the sign/regime question: agrees with `gamma-regime-trades` and Part 6.

## Quotes
- "Every trade is going to be held exactly 15 minutes. No stop, no targets. So the exit cannot flatter the entry" (~5:00)
- "It is not a regime line. It is a trigger line" (~8:40)
- "The call wall is not a ceiling but it's a milestone" (~9:35)
- "Remove the 20 best trades out of 1,500 and after cost there is no strategy" (~14:20)
- "This is not a final strategy. It is a research configuration, naive on purpose" (~14:45)

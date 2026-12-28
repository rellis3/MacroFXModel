# swing-lines-timeframes: do support/resistance lines or trend lines from candle swings turn price more than lines beside them?

**Pre-registered 2026-12-28, before any outcome was computed.** Only coin-toss copies of the market (every minute's direction randomised) were read for §5.

| | |
|---|---|
| ID / ledger ids | `swing-lines-timeframes-sr` (15 cells), `swing-lines-timeframes-trend` (15 cells) |
| Branch | `main` (laptop); this prereg is pushed to `research/swing-lines-timeframes` first so its date is on GitHub without a deploy |
| Register row | `plans/RESEARCH_REGISTER.md` → `swing-lines-timeframes` |
| Data | 34 markets (27 FX pairs, GOLD, NQ, SPX500, US30, DE30, UK100, US2000), OANDA 1-minute mid candles, 2016-10-21 → 2026-12-22 (the `swing-retrace-m1` cache). Past 2026-08-21 on purpose, see §7b |
| Seed | `20261227` (the coin-toss copies come from the audited `swing-retrace-m1` generator, fixed seed 20261223) |
| Uncertainty | calendar-month cluster bootstrap shared by all markets, B = 2000; 40 coin-toss copies. The larger SD is used |
| Scripts / outputs | `scripts/swing-lines-timeframes/` → `analysis/output/swing-lines-timeframes/` |
| Harness | own script: the unit is a line followed minute by minute, which `runStudy.mjs` does not handle |

## Run brief (plain English)

- **What we test.** Draw support and resistance at every confirmed swing high and low, and trend lines through pairs of them, on 5m, 15m, 30m, 1h and 4h candles. Follow price to each line minute by minute.
- **Why it matters.** The owner asked for these to be tested the same way as fibs. The confluence count and three bots give such lines weight without a test.
- **What changed since the last run.** The line: a price or slope instead of a fib depth.
- **The rule.** §4. A line must beat the same line moved a little up or down, by at least 2 points more than it does on coin-toss charts, in both halves, with a bar that allows for thirty tries.
- **What each outcome leads to.** §8.
- **One concept.** Price bounces at most lines about half the time. A line only means something if it does better than a line drawn next to it for no reason.

## 1. The claim

Owner, 2026-12-27: "what about support/resistance lines or even trend line engine?" and "test support/resistance and trend lines the same way".

## 2. Why it is not already settled

- Swing support/resistance against shifted lines: not tested. Near it: `level-p2-identity` (null, reach only); an unbanked gold/NQ/EURUSD swing retest (rejects 47.8 to 48.7%, no shifted lines);
  `confluence-levels-*`, `raw-line-touch-clock-*` (null, prior-day levels); `vol-layer-round-numbers` (null); `profile-levels-suite` (null, POC and value area).
- Trend lines on their own: not tested. Near it: chart-pattern breakouts (wedges, channels, flags; null).
- **Not covered by any of them:** number of swings on the line, its age, chart timeframe, and break-and-retest, each against made-up lines.

Method lessons applied: planted effect on the exact pipeline first; 40 placebo draws; decomposition cells centred on the control; the pass rule needs the whole interval above the bar;
a line already passed when it becomes known is never scored (the fault found in the range-line backtest on 2026-12-27).

## 3. Definitions, fixed in advance

- **Candles and swings.** As `swing-retrace-timeframes`: 5m to 1h on the clock, 4h from 17:00 New York; a swing beats the 3 candles either side and is **known when the third candle after it has closed**.
- **S/R line.** Horizontal, at every swing high (resistance) and swing low (support).
- **Trend line.** Through the new swing and one of the 10 same-side swings before it: falling highs or rising lows only, and no candle since the first anchor crosses it. If several fit, the one with most swings
  on it (within 0.03 day moves), then the longer. Drawn against candle number, as a chart does.
- **Watched for** 7 days (5m, 15m, 30m) or 28 days (1h, 4h) from the moment it is known.
- **Made-up lines.** The same line moved 0.15 and 0.30 day moves up and down (four copies). They can fall on other swings' lines, as any price can.
- **Scored only if** price is at least 0.10 day moves away on the near side when the line is known.
- **Turn.** The first run at a line that turns back 0.30 day moves: share whose furthest point is within 0.03 of the line, ÷ the rate in the strips 0.05 to 0.15 either side.
- **Bounce.** First touch: 0.10 day moves back before 0.10 through. Real line minus the mean of the four made-up lines.
- **Flip.** After price has gone 0.25 through, the first return from the far side: 0.10 on in the new direction before 0.10 back through. Real minus made-up.
- **Inside a minute.** The touch minute can score "through", never "back"; both in one later minute counts half.
- **Day move.** The daily volatility known at the start of that day.
- **Chance control.** 40 copies in which each minute keeps its size and shape but its direction is a coin toss, the same toss across markets, rounded to the market's tick. Same pipeline.

## 4. Hypotheses

No expectation is stated for any cell.

| # | Question | Pass bar |
|---|---|---|
| turn × 10 | Do runs end at the line more than just beside it? | the ratio a 1% extra chance of turning there produces (§5, per row) |
| bounce × 10 | Does a first touch bounce more often than at a made-up line? | +2 points over the coin-toss reading |
| flip × 10 | Does a broken line hold from the other side more often than a made-up one? | +2 points over the coin-toss reading |

**THE GATE**, per cell; all must hold and each is printed: Holm p < 0.05 over the 30 cells; above the coin-toss mean; **the whole 95% interval at or above the bar**;
both halves (split 2021-12-01) above the coin-toss mean of the same half. Fails with the interval below the bar and MDE no larger than the gap between the coin-toss mean and the bar = `NULL`; otherwise `UNDERPOWERED`.
**"Is one timeframe better?"**: no timeframe is called better unless it passes. The largest of ten numbers is not a finding.
**THE MIRROR**: resistance and support are measured symmetrically and pooled.

## 5. Power (coin-toss copies only)

On coin-toss charts a drawn line already reads up to 1.1 points of bounce and 1.06 of turn better than the lines beside it, although nothing there can react to it. So bounce and flip are scored as
points above that reading, and the turn bars below include it. (Set after reading the coin-toss copies, before the real data.)

MDE = 3.9 × SD (thirty cells, 80% power). Each cell of the table: lines scored per copy: chance mean, MDE, bar.

| Lines | turn (ratio) | bounce (points) | flip (points) | |
|---|---|---|---|---|
| S/R 5m | 823k: 1.065, 0.008, 1.11 | 1.99M: +1.07, 0.26, 2 | 873k: +0.84, 0.38, 2 | POWERED |
| S/R 15m | 558k: 1.064, 0.016, 1.11 | 1.02M: +0.82, 0.31, 2 | 445k: +0.71, 0.44, 2 | POWERED |
| S/R 30m | 353k: 1.063, 0.019, 1.11 | 572k: +0.71, 0.34, 2 | 249k: +0.63, 0.54, 2 | POWERED |
| S/R 1h | 214k: 1.062, 0.023, 1.11 | 331k: +0.61, 0.43, 2 | 159k: +0.59, 0.62, 2 | POWERED |
| S/R 4h | 59k: 1.060, 0.045, 1.11 | 85k: +0.53, 0.79, 2 | 41k: +0.47, 0.82, 2 | POWERED |
| trend line 5m | 412k: 1.037, 0.020, 1.12 | 920k: +0.40, 0.34, 2 | 243k: +0.27, 0.67, 2 | POWERED |
| trend line 15m | 296k: 1.041, 0.023, 1.12 | 512k: +0.25, 0.34, 2 | 164k: +0.19, 0.74, 2 | POWERED |
| trend line 30m | 193k: 1.047, 0.022, 1.11 | 301k: +0.21, 0.31, 2 | 105k: +0.14, 0.69, 2 | POWERED |
| trend line 1h | 116k: 1.050, 0.037, 1.11 | 174k: +0.14, 0.45, 2 | 69k: +0.08, 0.84, 2 | POWERED |
| trend line 4h | 34k: 1.057, 0.066, 1.11 | 50k: +0.09, 0.78, 2 | 22k: -0.03, 1.39, 2 | SHORT: turn |

Cells that cannot reach their bar on this table: trend line 4h (turn). They can be `UNDERPOWERED` but not `NULL`.
The engine agrees with a slow, separately written version on 30 market × timeframe × kind combinations (EURUSD, GOLD, NQ) and passes a changed-future test (`check.py`). If the real bootstrap SD is larger, the MDE
is restated from it and rules the verdict word.

## 6. Multiplicity

- **Scored: 30 cells**, Holm 0.05.
- **Decomposition, never a pass**, Benjamini–Hochberg q = 0.10 with the same sign in both halves, each cell centred on the same cut of the coin-toss copies: 260 cells = 30 × (3 asset classes, 3 groups of swings on the line, London+NY or not)
  + 10 × (touched within a day, or later; bounce only).
- Descriptive: share touched, time to touch, bounce rate at each made-up distance.

## 7. What this does NOT test

A trade, an entry, a stop or costs (mid prices). Lines a trader picks by judgement. Zones wider than a line. Swing strengths other than 3. Channels and patterns. Second and later touches of the same line. Lines stacked with other levels. Cause.

## 7b. QA exemptions

**QA exemption:** MISALIGNED - owner rule "analysis shows all data" (2026-12-02, repeated 2026-12-03 "never cap analysis at Aug again"): descriptive analysis for an information layer, run to the end of the data; no trading system is configured from it.

## 8. What each verdict changes

- **A cell passes** → that kind of line and timeframe earns a separate trading test with costs and a forward record. Nothing goes on the site as a signal from this run alone.
- **Null** → such lines stay a drawing tool; no trend line or S/R engine is built as evidence for a trade, and the owner is asked whether swing S/R should also stop counting in the confluence rating.
- **Underpowered** → say what would make it testable.

## Amendments

(none)

## RESULTS

Written to `analysis/output/swing-lines-timeframes/RESULTS.md`.

# market-stats — what are the touch, break and size statistics of each market's reference ranges (overnight/Asia, initial balance, opening range, prior day, ladder lines), and how far does each sit from a vol-clock random walk?

**Pre-registered 2026-12-12, before any outcome was computed.**

| | |
|---|---|
| ID / ledger id | `market-stats` (one descriptive family; rows are labelled, not individually verdicted) |
| Branch | `main` (laptop) |
| Register row | `plans/RESEARCH_REGISTER.md` → `market-stats` |
| Data | 34 OANDA CFDs, M1 mid (`VolRangeForecaster/data/m1`, `portfolioBacktest/cache`): 27 FX, GOLD, NQ, SPX500, US30, US2000, DE30, UK100. Window 2016-01-04 → last complete session in the cache (2026-12-02/03). All data, no lockbox cut: this is a descriptive reference table, not a strategy score (owner rule "analysis shows all data", 2026-12-03). Ladder lines: point-in-time `pit_*` widths from `analysis/output/forecast_history/<INST>.csv` (2016-03-28 →). |
| Seed | `20261212` |
| Uncertainty | day-block bootstrap, block 20 sessions, B = 1000 per row (paired real − null difference) |
| Scripts / outputs | `scripts/market-stats/` → `analysis/output/market-stats/` |
| Harness | own script (`scripts/market-stats/run.py`): needs M1 paths and a per-day shuffled null, which no harness provides |

Owner request 2026-12-12: a statistical trader's "market stats report" (transcript in chat: IB touch 98%, overnight high/low touch 97-98%, break-of-one-side then other side 28%, first-σ of the daily and IB range), extended with Asia-session interaction and C.OG-style ladder-line statistics, across every asset, refreshed monthly.

## 1. The claim

These are descriptive base rates, the numbers a trader quotes ("98% the IB gets taken"). The claim we test for each one is narrower: **is the rate different from what a random walk with the same intraday volatility clock gives on the same day?** A rate near the null is geometry (still useful for targets and sizing, not an edge). A rate well away from the null, stable across halves, is structure worth a strategy prereg.

## 2. Why it is not already settled

Nearest banked entries: `tpo-initial-balance` (IB accept-follow / poke-fade on NQ+ES: NULL, a trade test, not touch rates); `asia-day-bias` (Asia direction → day direction: NULL; this study does not test direction); DailyOpenResearch §7-9 (Asia both-sides 35-54%, PDH/PDL touch 42-56%, gap fill, 3 instruments, no per-day vol-clock null); `range-edge-limit-fade`, `range-ladder-placebo` (Asia edge fades: NULL, trades); `raw-line-touch-clock`, `line_touch_reach`, `day-recon-reach-calibration`, path-map (ladder-line touch and next-rung reach, partly overlapping Group C). None gives one table across 34 instruments with every rate next to a same-day vol-clock null, none covers the US-cash IB/overnight set on CFDs, and none is built as a refreshable reference. No row re-tests a banked trade.

## 3. Definitions, fixed in advance

**Frames.**
- **L (all 34):** London date, 00:00–22:00 London (`london22`). Open = first M1 bar at/after 00:00 London. Weekends excluded; days with < 600 bars dropped.
- **U (NQ, SPX500, US30, US2000):** NY date; Globex overnight 18:00 NY (previous day) → 09:30 NY; RTH 09:30–16:00 NY. Days with < 300 RTH bars dropped (half days).
- **E (DE30, UK100):** inside frame L; cash 08:00–16:30 London; "pre-cash" = first bar of the London day → 08:00 London.

**Reference ranges** (high/low over the window, from M1 highs/lows) and the **evaluation window** in which touches are counted:

| Range | Instruments | Build window | Evaluated over |
|---|---|---|---|
| ASIA | all with bars (UK100 has none) | 00:00–06:00 London | 06:00–22:00 London |
| LON_IB | FX, GOLD | 08:00–09:00 London | 09:00–22:00 London |
| NY_IB | FX, GOLD | 08:00–09:00 NY | 09:00 NY–22:00 London |
| LON_OR5/15/30 | FX, GOLD | 08:00 + 5/15/30 min | end of OR → 22:00 London |
| PD (prior day) | all | prior frame-L session 00:00–22:00 | whole of today's frame L |
| GLOBEX (ON) | U | 18:00 NY prev → 09:30 NY | 09:30–16:00 NY |
| RTH_IB | U | 09:30–10:30 NY | 10:30–16:00 NY |
| RTH_OR5/15/30 | U | 09:30 + 5/15/30 | → 16:00 NY |
| RTH_PD | U | prior RTH 09:30–16:00 NY | 09:30–16:00 NY |
| PRECASH | E | first bar → 08:00 London | 08:00–16:30 London |
| CASH_IB | E | 08:00–09:00 London | 09:00–16:30 London |
| CASH_PD | E | prior 08:00–16:30 | 08:00–16:30 |

"Touch" = an M1 high ≥ range high (low ≤ range low) in the evaluation window. A ≥ comparison is a touch; "take out" in the transcript we treat as touch.

**Statistics per range** (each one row; the condition column says which days count):
1. P(touch high), P(touch low), P(touch either), P(touch both).
2. Split by where the evaluation window opens: inside the range / above / below. For IB and overnight also by "evaluation open inside the prior day's same range".
3. P(other side touched later | one side touched first) — the "takes out the high, then the low" stat.
4. Extensions: given the side touched first, P(reaching 1.5x, 2x, 3x the range width measured from the far side, i.e. edge + 0.5/1/2 widths).
5. Timing: share of touches (of those that happen) by checkpoint (frame-specific, e.g. 08:00/10:00/12:00/14:30/16:00/20:00 London; 10:00/11:00/12:00/14:00/16:00 NY).
6. For PD: P(revisit prior high | opened above it) and P(revisit prior low | opened below) — the gap stats; P(touch prior close).

**Size statistics** (no null, descriptive): mean, sd, p25/p50/p75/p90 of each range width and of the day range, in % of the open and in ADR units (ADR = median frame-L HL of the previous 20 sessions, point-in-time). "1σ of the daily range" = mean + 1 sd of the HL distribution.

**Group B (Asia interaction, all instruments with Asia bars):** Asia width in ADR, bucketed by its point-in-time percentile vs the previous 250 sessions (tercile: small/mid/large). Per bucket: P(touch both sides after 06:00); P(Asia high or low is the day's 00–22 high or low); P(Asia midpoint revisited after the first break); P(day HL ≥ pit HL p50 / p75 line).

**Group C (ladder lines, all 34):** lines from `forecast_history` `pit_{oh,ol,hl,oc}_{p50,p75,p90}` (% of the session open). OH line = open·(1+w), OL = open·(1−w). Rows: P(touch OH/OL p50/p75/p90 by 22:00); P(HL ≥ HL p50/p75/p90); P(next rung | rung touched); P(opposite p50 | OH or OL p50 touched first); same split by hour of the first touch (00-08 / 08-12 / 12-16 / 16-22 London); P(22:00 close back inside the line | touched); P(p75 by 22:00 | p50 touched during Asia).

**Group D (day so far):** at 08:00, 10:00, 14:30, 16:00 London, range used so far ÷ pit HL p50 in buckets (<0.5, 0.5–0.8, 0.8–1.0, ≥1.0). Per bucket: P(new day high or low after the checkpoint), P(day HL reaches the HL p75 line), P(reaches p90).

**Null.** Per day, the M1 bars are shuffled **within each clock hour** (each bar keeps its log close-to-close return and its high/low offsets from the previous close; the open and the hourly vol profile are kept, the order inside each hour is randomised). Prior-day ranges and lines stay fixed. Two shuffles per day; every statistic is recomputed on them. This is the vol-clock random walk.

**Vol regime** (descriptive split): point-in-time percentile of the 20-session median HL among the previous 250 sessions, terciles.

## 4. Hypotheses

Expectation (a guess, written before running): most touch rates sit within 3pp of the null (geometry). IB and overnight touch rates near 90-98% on both real and null. The "other side after one side breaks" rates may sit below the null (trend days persist, the shuffled walk mean-reverts across hours less) — no direction is assumed.

Labels per row (not verdicts):
- **STRUCTURAL**: |real − null| ≤ 3pp.
- **INFORMATIVE**: |real − null| ≥ 5pp, block-bootstrap 95% CI of the paired difference excludes 0, same sign and ≥ 3pp in both halves (split at the median date), and passes BH q = 0.10 across all rows of that instrument.
- **BETWEEN**: everything else.
Rows with n < 100 days are shown greyed and never INFORMATIVE.

THE GATE for the family: none, it is descriptive (study verdict CONTEXT). THE MIRROR: the null itself; plus a pooled check that the null rates for a pure geometric stat (P(touch either side of ASIA) when opening inside) sit within 2pp of the real rate on EURUSD — if not, the shuffle is broken (audit before reading anything).

## 5. Power

At n ≈ 2,600 days, a 50% rate has SE ≈ 1pp; the paired difference SE is smaller (same day). A 5pp gap is detectable at roughly 4-5 SE on full-sample rows; conditional rows with n ≈ 300 have SE ≈ 3pp and cannot be INFORMATIVE below ~8pp, which the n display makes visible.

## 6. Multiplicity

About 150-250 rows per instrument, ~7,000 in total. BH q = 0.10 within each instrument; the 3pp-in-both-halves rule is the main guard. Anything INFORMATIVE is a pointer for a strategy prereg on its own, never a result.

## 7. What this does NOT test

No trade, no costs, no direction call, no entry. Not C.OG's real lines (88 days in KV; left for a separate check). Not futures (CFD only; CFD ≈ futures for NQ, ratio 1.02).

## 8. What each label changes

STRUCTURAL rows go on the stats page as target/sizing references with "geometry" shown. INFORMATIVE rows go on the page flagged and on the research board as candidate preregs. The page refreshes monthly from the same script.

## Amendments

### A1 — 2026-12-12 — PRE-RESULTS
Null changed. A permutation *within* each clock hour keeps every hourly close identical to the real day, so it can only test minute-level ordering and would call every cross-hour pattern (trend days, "high then low") geometry by construction. New null: each bar's log return and high/low offsets (from the previous close) are divided by the instrument's average bar size for its 30-minute clock slot (RMS over all sessions, same frame), the standardised bars are permuted across the whole frame-day, then rescaled by the destination slot's average size. This keeps the day's own shocks and the intraday vol clock and destroys order. Two shuffles per day, seed 20261212. No outcome had been computed.

### A2 — 2026-12-12 — POST-HOC (results seen)
Bug audit found the A1 null does not keep the vol clock at the opens: with 30-minute slots the spike in the first
minutes after 08:00 London / 09:30 NY is averaged away, so the null's 5-minute opening range is 18-61% narrower than
the real one (EURUSD 1.18x, GOLD 1.24x, NQ 1.52x, DE30 1.61x; IB 1.07-1.13x on gold/indices). That inflates every
opening-range and IB gap. Fix: the same null with **1-minute slots** (`MS_SLOT=1`, outputs in
`analysis/output/market-stats/slot1/`). Because results were seen, the fix may only demote: the page shows the 1-minute
null's numbers, and a row is labelled structure only if it is INFORMATIVE under **both** nulls. Controls kept:
the random-walk-in control (0 INFORMATIVE rows on EURUSD/NQ/GOLD) is re-run on the 1-minute null.

### A3 — 2026-12-12 — POST-HOC (results seen): the playbook layer, descriptive only
Owner asked for the statistics a statistical trader trades from. Added `scripts/market-stats/playbook.py` (same data, sessions,
seed and 1-minute vol-clock null; outputs `analysis/output/market-stats/playbook/` and `market-stats-playbook.json`). For each
main range (Asia, London IB, New York IB, prior day, pre-cash, cash IB, Globex, RTH IB, RTH OR15, prior RTH) it adds:
(1) adverse move before each touch and time of touch; (2) a clock table every 30 minutes: given the sides taken so far and
where price sits, the chance of each side later (range clock, days opening inside only) and of a new day high / low (day
clock, by range used vs ADR and position); (3) splits by weekday and by US CPI / NFP / FOMC days (calendar tags; days past
calendar coverage untagged); (4) the rate over the last 250 sessions; (5) alternative definitions of the "overnight high
taken, low ~2%" claim; (6) fixed trade templates after the first break, in R: FADE (target mid or other side, stop 0.25 /
0.5 / 1.0 x range beyond) and BREAK (target 0.5 / 1.0 x beyond, stop 0.25 x / mid / other side), held to the window end at
most. Fill rule, headline = honest: stop counted on the entry bar, target not, a bar touching both is a loss; the
optimistic bound (target counted on the entry bar, stop not) is reported next to it. Costs: measured OANDA spread for FX and
gold (/api/spread-profile, entry-hours mean, saved with the outputs), estimates for indices, one spread per round trip.
**Nothing here is promoted.** A template whose net R has a CI above 0 in both halves after BH (q 0.10 over every template
in the market) is shown as an "edge candidate" for a new prereg and a forward test, never as a result. Every other number
is a description of what happened, for targets, stops and timing.

### A4 — 2026-12-22 — POST-HOC (parent results seen; no outcome of the new rows computed)
Owner asked for the "opens inside the prior day's IB" row (Morad Askar: the break is then more likely and "explosive").
The break-rate half was already registered (section 3, statistic 2) and is in the outputs as `touch_either|inPrev` /
`outPrev`, `touch_both|inPrev` / `outPrev` and `other_after_first|inPrev`. The size half was not. Added to
`range_block`: `ext1.5x / ext2x / ext3x_after_first|inPrev` and `|outPrev`, the existing extension statistic (days
opening inside today's range, first break one-sided) split by whether the session opened inside yesterday's range of
the same kind. Applies to every range that already carries the split (Asia, London IB, cash IB, Globex, RTH IB). Same
null, labels and bootstrap. Descriptive rows only; nothing is promoted. The rows partition the `|in` extension rows
(checked on synthetic days). They appear at the next refresh on the machine that holds the M1 caches; the BH family
per instrument grows by up to 6 rows per range, so q-values of other rows move slightly at that refresh.

## RESULTS — run 2026-12-12

**CONTEXT.** Full write-up: `analysis/output/market-stats/RESULTS.md`. Mirror passed; random-walk control 0
INFORMATIVE rows on both nulls; A2 fixed a null fault at the opens. 8,594 rows: 5,865 geometry, 898 structure (both
nulls), 2,058 unclear, 1,773 small n. The trader's IB/overnight touch rates reproduce within ~2 pts and are geometry.
Structure concentrates in four families: Asia compression (breaks run 2-3x Asia more than random, 21-23/27 FX), day
shape persistence (quiet late days stay quiet, 20/27 FX), line touches that stay broken (indices, gold, 13/27 FX) and
opening-range first breaks that hold. All are prereg candidates, none is a strategy.

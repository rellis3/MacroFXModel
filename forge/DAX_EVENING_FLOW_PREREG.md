# dax-evening-flow — do the ForexLAB "DAX Evening Flow" filters pick evenings that beat buying every evening, net of costs?

**Pre-registered 2026-12-31, before any outcome was computed.** No DE30 price data was present in the session that
wrote this file (see "Data" below), so nothing here was shaped by a look at the result.

| | |
|---|---|
| ID / ledger id | `dax-evening-flow` (two scored cells: `dax-evening-flow-net`, `dax-evening-flow-filter`) |
| Branch | `claude/epic-knuth-ubvgu5` |
| Register row | `plans/RESEARCH_REGISTER.md` → `dax-evening-flow` |
| Data | DE30 (OANDA `DE30_EUR`) M1 bid/ask, `data/m1_bidask/dax_m1.parquet`, 2016-10 → **2026-08-21** (lockbox cut; London session dates ≤ 2026-08-21) |
| Seed | `20261231` (every script in this study) |
| Uncertainty | date-clustered block bootstrap, block 20 sessions, B = 2000; random-entry placebo, 2000 draws |
| Scripts / outputs | `scripts/dax-evening-flow/` → `analysis/output/dax-evening-flow/` |
| Harness | own Python script: the rule is a port of one MQL5 EA and needs an M1 bid/ask path for stops and targets, which neither `runStudy.mjs` nor `study.mjs` provides |

## 1. The claim

Source: the open-source MQL5 Expert Advisor "ForexLAB DAX Evening Flow v1.51"
(`github.com/ea-forexlab/open-source-forex-ea`, `experiments/market-anomalies/dax-evening-flow-h1-v151`, MIT licence),
read by the owner and this session on 2026-12-31. Its README reports, for the relative-activity preset "C01"
(2020-01-01 to 2026-11-19, one broker, MT5 tester): 556 trades, profit factor 1.61, net +5,966.66 USD on 10,000 at
0.01 lots. Its own metadata says: no out-of-sample segment, costs not reconciled, the published v1.51 code was never
backtested, and "Evening activity and directional-flow filters may affect the distribution of long signals on the DAX."

The claim tested here is that one, made precise: **on DAX evenings, the EA's three filters select long entries whose
net return is positive and is better than the same long trade taken on every eligible evening hour.**

Edge source (method lesson 4): the EA names none. The candidates are (a) the equity risk premium earned while long
through the US afternoon, which any always-long benchmark also earns; (b) a short-horizon momentum or flow-persistence
effect, which is what the filters would have to be measuring. Only (b) is a claim about the EA; the design separates them.

## 2. Why it is not already settled

`evidence-check` (2026-12-31): no Evidence Book entry, register row or prereg holds a DE30 evening or late-session
long-only rule. Nearest entries, none of which answers this:

- `overnight-hold-nq` (underpowered): NAS100 long 20:00 → 14:30 UK. Different market, a 18.5-hour hold with financing, no filter.
- `ema9-vwap-20bar` (underpowered gross, null net): DE30, but an EMA/VWAP cross inside the cash session.
- `tpo-ib-candle` (null): 30-minute close location on NQ/ES futures to the next 30 minutes. Same ingredient as the
  EA's flow filter, different market, horizon and no volume weighting.
- `live-range-features`, `flow-columns-absorption`, `line-reaction-approach` (null): tick volume as a feature, on range
  or at vol lines, not as a long-continuation filter in a fixed time window.

This is a test of a published third-party rule as written, not a re-cut of any of those.

## 3. Definitions, fixed in advance

**Clock.** The EA's "server time" is UTC+2 in winter and UTC+3 in summer, switching on US daylight-saving dates. That is
New York wall-clock time + 7 hours. All hours below are on that clock.

**H1 bars.** Built from M1 **mid** prices: an H1 bar exists for every server-clock hour holding at least one M1 row;
open = first M1 open, high/low = max/min of M1 highs/lows, close = last M1 close, tick count = sum of M1 `volume`.
Lookbacks count bars, as in MT5, not clock hours.

**The setup (preset C01, every value copied from `C01_relative_baseline.set`).** On the first minute of a new H1 bar
whose opening hour is 17–22, with the bar just closed opening in hour 17–20 on a Monday–Friday, and no position open,
enter long if all three hold on closed bars only (index 1 = the bar just closed):

1. Price deviation: (close₁ − mean of closes 1..80) ÷ sample SD of closes 1..80 **< 2.0**.
2. Relative activity: mean tick count of bars 1..252 ÷ mean tick count of bars 253..1260 **< 1.20**.
3. Flow: Σ over bars 1..20 of tick count × (2 × (close − low)/(high − low) − 1), with 0 for a zero-range bar,
   ÷ (sample SD of tick count over bars 1..50 × √20) **> 0.6**.

A missing value in any filter is a rejection. One position at a time.

**Exits.** ATR = Wilder ATR(14) of H1 true range at bar 1, warmed up over 168 bars as in the source. Stop = entry −
4.0 × ATR, target = entry + 1.5 × ATR. Time exit at 22:55 server time, or 5 minutes before the last M1 row of that
server day when the feed stops earlier (counted and reported). The EA's 200-bar holding limit never binds.

**Fills and costs.** Entry at the **ask open** of the first M1 row of the entry hour. Stop when an M1 **bid low** ≤ stop,
filled at the stop price, or at the bid open when the bar opens below it. Target when an M1 **bid high** ≥ target,
filled at the target. Stop and target in the same minute counts as the stop. Time exit at the bid open of the exit
minute. No financing: every trade is flat before 17:00 New York. A second "optimistic" pass (target before stop in a
shared minute) is reported beside it; the headline is the pessimistic one. Costs are OANDA's own spread at that minute,
not the EA's broker.

**The outcome.** Net return per trade in basis points of the entry ask.

**The control ("always long").** Identical in every respect (hours, weekdays, one position at a time, ATR stop and
target, time exit, fills) with the three filters removed. This is the trade-management-on-unfiltered-entries control
of method lesson 27: whatever the exits and the evening window earn on their own shows up here.

**The placebo.** 2000 draws. Each draw picks, within each calendar year, as many entry slots from the control's
eligible slots as the filtered rule took that year, subject to the same one-position rule, and scores them the same way.

**Instruments.** DE30 only.

**Sample and split.** 2016-10 → 2026-08-21. **Segment P = entries before 2020-01-01**: the EA's reported tests all start
2020-01-01, so this segment is out of time for its authors. **Segment F = 2020-01-01 → 2026-08-21**, their fitting window.

**Bar builder note (owner's rule 2026-12-13).** Highs and lows come from M1 bid rows of the OANDA bid/ask file, checked
clean in `analysis/output/costs/BIDASK_QUALITY.md`. The script asserts no row has high = low = open across a whole
entry-to-exit path before reading a stop or target.

## 4. Hypotheses, expectation first

No expectation of the sign is stated for a or b: nothing in our record tests this rule, and a prior about "ideas like
this" is not evidence.

| # | Question | Pre-registered expectation |
|---|---|---|
| a | `dax-evening-flow-net`: is the filtered rule's mean net return per trade above zero? | none stated |
| b | `dax-evening-flow-filter`: is the filtered rule's mean net return per trade above the always-long control's? | none stated |
| c | Does the always-long control itself make money net? (descriptive: this is the drift the filters ride on) | none stated |
| d | **THE GATE** | see below |
| e | **THE MIRROR**: short entries with flow < −0.6, the other two filters and all exits mirrored (bid entry, ask exits). Descriptive. If long and mirror both pass against their controls the flow measure carries information; if only the long passes, drift is the simpler reading | none stated |

**THE GATE. `VALIDATED` needs every line; each is printed pass or fail in RESULTS.md:**

1. Cell a: bootstrap 95% interval of the mean net return excludes zero on the upside, Holm-corrected with cell b.
2. Cell b: bootstrap 95% interval of (filtered mean − control mean) excludes zero on the upside, Holm-corrected with cell a.
3. Placebo: the filtered rule's mean net return is at or above the 95th percentile of the 2000 placebo draws.
4. Segment P: the filtered mean net return and the filtered-minus-control difference are both positive.
5. Segment F: the same two are both positive.
6. Positive control (below) recovered.
7. MDE for cells a and b at or below the 3 bp pass bar (§5).

Fails with line 7 passing → `NULL`. Fails with line 7 failing → `UNDERPOWERED`. A cell a pass with a cell b fail is
reported as exactly that: "long DAX evenings made money; the filters added nothing measurable".

**Positive control (method lesson 1), run before the real scoring.** On a copy of the M1 file, add a drift of +5 bp
spread evenly over the 4 hours after every hour where the filters pass, and nothing elsewhere. The pipeline must
return a filtered-minus-control difference whose interval contains +5 bp minus the part cut off by exits, and excludes zero.

## 5. Power

No price data was available when this was written, so the SD below is an assumption and is marked as one. **Amendment
A1 (PRE-RESULTS) replaces it with the SD of the always-long control's trades before any filtered trade is scored**, as
the template allows.

| Cell | Planned n | Outcome SD | Design effect | MDE (80% power, α = 0.025) | Pass bar | Verdict |
|---|---|---|---|---|---|---|
| a net > 0 | ~790 (C01 made 556 in 6.9 years ≈ 80 a year × 9.9 years; our feed's count will differ) | assumed 35 bp | 1 (one position at a time, flat daily) | ≈ 3.0 × 35 / √790 ≈ 3.8 bp | 3 bp | to be set by A1; on the assumption, UNDERPOWERED by a margin |
| b filtered − control | ~790 vs control ~2,400 | assumed 35 bp both | 1 | ≈ 3.0 × 35 × √(1/790 + 1/2400) ≈ 4.3 bp | 3 bp | to be set by A1; on the assumption, UNDERPOWERED by a margin |

The 3 bp bar is the smallest per-trade edge judged worth having: about three times a normal DE30 round-trip spread.
It is a judgement, fixed here. If A1 shows MDE > 3 bp the study still runs, as a description, and its best possible
verdict for a miss is `UNDERPOWERED`. The design cannot be lengthened: 2016-10 is where the bid/ask file starts.

## 6. Multiplicity

- **Scored cells: 2** (a and b), Holm at α = 0.05. The gate is conjunctive over both plus the placebo and both segments,
  which is stricter than Holm alone.
- **One variant only.** C01 as published. The EA's absolute-activity preset (199 trades, the higher profit factor) is
  **not run**: its ceiling of 2,520 ticks per bar is a count on another broker's feed and has no meaning on OANDA's.
  H02 and H03 are not run. Nothing is tuned.
- Disaggregation (by year, by entry hour, by weekday, by exit type): BH q = 0.10 with the chance baseline; a surviving
  slice is a candidate for its own prereg, never a result.
- Promotion to anything live needs |t| ≥ 3 on cell b and a forward record.

**Pre-registered decomposition (owner's rule 2026-10-27), reported whatever the verdict, each against the always-long
control and the placebo:** each filter alone; each pair of filters; exits replaced by "hold to 22:55, no stop or target";
expectancy split into P(target), P(stop), P(time exit) and the mean of each (method lesson 20); the evening window
against the same always-long trade started in each other hour of the day.

**Descriptive benchmark:** DE30 buy and hold over the same window, mid to mid, with no financing charged. It flatters
buy and hold and is labelled so.

## 7. What this does NOT test

- **Not the EA's own backtest.** OANDA's DE30 feed has different tick counts, session hours and spreads from the EA's
  broker, so trade counts and dates will not match its reports. A miss here says the rule does not carry to our feed
  at our costs, not that its reports were wrong.
- Not the absolute-activity preset, not any optimised preset, not position sizing, not prop-firm rules.
- Not DAX futures (FDAX): real volume might behave differently from CFD tick counts.
- Not live execution: fills are at recorded bid/ask with no slippage beyond the spread.
- A pass on cell a alone says nothing about the filters.

## 8. What each verdict changes

- **Validated** → two ledger entries (domain `misc`), a row in `plans/MISC_STUDIES.md`, and a forward record with the
  rule frozen (step 7 of the protocol). Nothing is traded on it; "validated in sample" is the most that may be said.
- **Null** → banked as a null with the decomposition; any component that beats control and placebo in both segments
  after BH is listed in `plans/MISC_STUDIES.md` as an input for a later prereg.
- **Underpowered** → banked as such with the MDE; closed on OANDA data, reopened only with a longer or different feed
  (FDAX futures with real volume).

## Amendments

### A1 — 2026-12-31 — PRE-RESULTS

`score.py --stage power` on `data/m1_bidask/dax_m1.parquet` (laptop), 2016-10-24 to 2026-08-21, 2,771,929 M1 rows,
47,444 H1 bars, 9,626 eligible evening slots. The stage prints a spread and counts only: no mean return of any rule
was printed or read. (A first power run used an unpushed duplicate of the script whose control was all slots, not the
rejected ones; it printed the same SD and trade count and no mean. That duplicate was discarded.)

| Cell | n | Outcome SD (standalone always-long trades) | MDE (80% power, α = 0.025) | Pass bar | Verdict |
|---|---|---|---|---|---|
| a net > 0 | 711 filtered trades | 38.1 bp | 4.4 bp | 3 bp | **UNDERPOWERED by design** |
| b filtered − control | 711 vs 7,755 rejected slots (÷ 4 for overlap) | 38.1 bp | 5.2 bp | 3 bp | **UNDERPOWERED by design** |

Consequence, fixed now: gate line 7 fails, so this run **cannot return VALIDATED and cannot return NULL**. It runs as
a description. Whatever the numbers, the banked verdict is `UNDERPOWERED`, with the estimate and interval stated. The
design can see an edge of about 4.4 bp a trade or more; it cannot rule out a smaller one.

Also noted from the same run: 1.2% of M1 rows have high = low on both bid and ask (single-print minutes).

### A2 — 2026-12-31 — PRE-RESULTS

Written after running the finished pipeline on made-up zero-drift price series only
(`score.py --synthetic`, eight series). No DE30 data existed in the session and no outcome had been computed.
The harness check showed the §3 control was not like for like, so four things change:

1. **Cell b's control.** The sequential "always long" rule enters at the first eligible hour and holds longest, so its
   trades are longer than the filtered rule's, which would hand it more of any evening drift. Cell b now compares the
   filtered trades with the **standalone always-long trade taken at every eligible slot the filters reject** (same
   exits and fills, overlaps allowed), **weighted to the filtered trades' entry-hour mix**. On the eight zero-drift
   series this difference averaged −0.04 bp. The sequential always-long rule stays as question c, descriptive.
2. **Placebo.** Draws are matched by year **and entry hour**, from all eligible slots.
3. **Positive control.** The +5 bp is planted in the 60 minutes after each **taken** filtered entry (not four hours
   after every filter pass, where overlapping plants stacked to about +10 bp). Recovered means: the filtered mean
   rises by 3.0 to 5.5 bp and the cell b difference rises by at least 2 bp. On the made-up series the rises were
   3.6 to 4.9 bp and 2.5 to 4.4 bp.
4. **Hour-of-day row of the decomposition.** Always long from each hour of the day with the same stop and target and
   a fixed 3 hour 55 minute time exit for every hour, the evening hours included, so the hours are comparable.

Power for cell b uses the rejected slots' count divided by 4 (slots within one evening overlap). On the made-up
series the cell b interval was about ±3.3 bp, wider than the 3 bp bar, so **cell b may be UNDERPOWERED by design**;
A1 settles that on the real control sample.

### A3 — 2026-12-31 — POST-HOC (results seen)

From the `bug-audit` agent's report on the first full run. It reproduced all 711 trades and every filter value from
the raw file with separate code (largest return difference 0.0007 bp). Describes and corrects only; no gate line and
no verdict changes.

1. **Placebo slip fixed.** The draw checked a new slot for overlap against the last 12 slots taken, not against the
   slots taken that day, so a draw held about 56 overlapping pairs. Fixed to a per-day check and rerun: placebo mean
   0.49 → 0.50 bp, p95 2.89 → 2.73 bp, the rule's percentile 74.7 → 74.9. Gate line 3 fails both ways.
2. **Counts the prereg promised and the first run did not print**, now in `results.json`: 37 days where the feed
   stops before the 22:55 deadline, touching 17 filtered trades. No entry-to-exit path is flat throughout (audit: 0 of
   711; the script reports the overall share, 1.2% of minutes, and does not assert per path).
3. **Added, descriptive:** the standalone return of all 1,871 slots that pass the filters, including the 1,160 the rule
   could not take because a position was open. This is the audit's caution on cell b and is reported beside it.
4. **Not done, stated:** the decomposition rows are reported against the hour-matched control only, not against a
   placebo (§6 said both). Slots with a missing filter value (warm-up, before 2017-03-01) are in neither arm, where §3
   called them rejections. The hour-of-day table's 3 h 55 min hold is cut short by the day's end for entry hours 20 to
   22. Each per-filter row's control is the slots **that filter alone** rejects.

---

## RESULTS

Written to `analysis/output/dax-evening-flow/RESULTS.md`. Nothing above this line changes after the run.

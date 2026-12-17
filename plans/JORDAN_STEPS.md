# Jordan's steps: what he asked, what we did, what is left

**Written 2026-12-09** from every Jordan message the owner pasted between 17 Nov and 2 Dec 2026 (three session
transcripts), checked against the research register. Jordan (CT) is a C.OG group member who trades a vol-line system on
gold, NQ, EUR/USD and EUR/JPY. Ken is a colleague who also follows Jordan; his numbers are comparison only.

All of this is on one page: jordan-line-system.html (assets, portfolio, trades, examples, these steps). Work through the open steps (§2) in order. When one changes status, update this file, the register and the research board.

Status words: **DONE** (tested and banked), **PART** (part of the ask is done), **OPEN** (not started),
**ASK** (needs an answer from Jordan before any test).

## 1. Jordan's messages in order, mapped to our studies

| # | Date | Jordan said (short) | What we did | Verdict | Status |
|---|---|---|---|---|---|
| 1 | 17 Nov | "Tell me how you set your SL and TPs and share a result of your MAE analysis, futures only" | `line-touch-mae-futures` v1–v2. MAE/MFE at every touch, NQ/6E/GC, touch 1–4+, hour, weekday. Page sent to him | lines ≈ placebo, 50/50 back vs through | DONE |
| 2 | 17 Nov | Median ticks, every level, what if 2 levels are within a few ticks | Stacks measured (`line-touch-mae-futures` v2, `level-stack-stop`, `jordan-lines-mae`) | stacks = quiet days, no extra turn | DONE |
| 3 | 19 Nov | Clue: "The best forecaster will not result in the best system" | `jordan-system-race`: HL calc picked by trade result vs QLIKE | UNDERPOWERED/NULL. Now see step 20: his recipe lines beat ours on 6E before costs | PART (see §2 step B) |
| 4 | 20 Nov | A good forecaster gets the high, low and HL range right. If it is very good at the close, "that's a problem for us because we use the close level as reversing points" | `ladder-exhaustion-accuracy` (ours 13% nearer the high/low than his recipe), `close-level-reversal`, `close-reversal-confirm` | NULL as reversal points on their own | DONE |
| 5 | 23 Nov | His daily format: HL range + Close+ + Close−, median / P75 / P90 (OC dropped) | Close+/Close− built per line on the site and export; OH/OL removed from Jordan work | built | DONE |
| 6 | 23 Nov | Asked whether we tested other anchor times. Owner: QLIKE picks the calc per line | `ladder-anchor-sweep` | UNDERPOWERED; keep 00:00 London | DONE |
| 7 | 23 Nov | His vol numbers (gold 41.9%, NQ 57.1%) were far above ours | `ladder-wide-race`, `ladder-jordan-recipe`: his = 3-day true range × textbook constants | ours scores better on QLIKE and on the high/low | DONE |
| 8 | 26 Nov | He picks trades "based on historical analysis of what happens at the levels", no extra confirmation | `jordan-level-history-select` | NULL x2 | ASK (which history statistic?) |
| 9 | 27 Nov | Strip out the trail stop; keep break-even | Trail removed. BE tested as a switch | BE on is worse | DONE |
| 10 | 27 Nov | MAE stop per level type, not one for all levels | `gold-rolling-mae-window` per-level arm | per-level misses 2× pooled | DONE |
| 11 | 27 Nov | Rolling MAE ("jackets"): test at least 10 windows, 1 day to months, IS and OOS | `gold-rolling-mae-window` | 1–6 months about equal; gold/NQ 2m, 6E 1m | DONE |
| 12 | 27 Nov | Do the same on gold, NQ, EUR; the window differs per instrument | same study, all three | as above | DONE |
| 13 | 27 Nov | "The total R is positive"; "system is not ready yet" | `gold-line-system-base`, `gold-line-system-jordan` | gold positive on 1-minute bars, later shown to be lookahead (#15) | DONE |
| 14 | 27 Nov | Show the equity curve | line-system-backtest.html shows equity + trades | built | DONE |
| 15 | 27 Nov | "Never use spread unless you are using tick data". Owner (28 Nov): he uses tick data to time the retouch | `gold-line-tick-check`, `line-system-tick-3mkt` (Dukascopy tick paths) | gold +0.30 → +0.08R; the 1-minute edge was the intrabar lookahead | DONE |
| 16 | 27 Nov | Set a value for the poke / arm per instrument, don't overfit, IS and OOS, try poke as % of stop | `gold-line-poke-size` (gold only) | NULL | PART (NQ, 6E not run) |
| 17 | 27 Nov | Don't target 5R with a $20–25 stop (Ken). Target is VWAP | VWAP fixed and moving, futures VWAP, Globex vs London reset (`line-system-dynamic-vwap`, `line-system-vwap-anchor`) | NULL: the choice of VWAP form moves results ≤ 0.01R | DONE |
| 18 | 27 Nov | "Every result needs to be visualized": trade examples on the chart for each year, for every case | backtest page has candles per trade; no per-year example pack per study | — | PART |
| 19 | 27 Nov | Slow down; it took him weeks to build the forecasting system | — | — | standing rule |
| 20 | 2 Dec (owner) | He trades gold, NQ, EUR/USD and EUR/JPY with this template, profitably. Why not us? | `line-system-target-stop-pick`, `line-system-mae-pct-stop`, `line-reaction-decomp`, `line-edge-gold-vs-eur` | gold +0.08R net (CI crosses 0), NQ ~0, 6E −0.27R: 6E has no gross edge and costs 0.26R a trade. His recipe lines: 6E +0.18R gross (UNDERPOWERED), still −0.16 net | DONE |

## 2. Open steps, in order

**A. Send Jordan the questions (SKIPPED: owner 2026-12-10, Jordan won't share his analysis or costs).** One message, no stop question (settled by #11). Ask:
1. What does a 6E / EUR/USD trade cost him in ticks or R, and does he trade the futures or a CFD?
2. Which statistic does he read from a level's history (#8): win rate at 1R, MAE against the stop, the lookback, the time of day?
3. Can he share a handful of real fills (gold and EUR/USD), so we can check our fill rule matches his?

The answers decide B and D. Nothing else waits on them.

**B. Jordan's recipe lines on 6E: confirm on new days only (FORWARD: arm B1 of `line-system-forward-record`, scored on or after 2027-06-02).** This is his clue #3 showing up: a cruder
forecaster made a better 6E system before costs (+0.18R vs ours, `line-edge-gold-vs-eur`). Register it as its own study and
add it as a layer on top of our lines, which stay as they are. Score it on sessions after 2026-12-02 only. It still loses after costs
(−0.16R), so it only matters if A shows his costs are much lower than ours.

**C. Poke size on NQ and 6E (NOT STARTED: `line-poke-size-nq-6e`, #16).** Same 10 arms as `gold-line-poke-size`, IS 2021–22, OOS 2023–26, tick fills.
Gold was NULL, so expect little, but it is the one Jordan task we only did on one market.

**D. EUR/JPY (INVALID RUN, must be re-run: `line-system-cfd-scan` with 14 other CFDs; futures twins in `line-system-portfolio-scan`, #20).** The fourth market he trades and the only one we have never run. Needs the line build and a
cost figure first (no NT8 future of our own; Dukascopy ticks exist). Run the same template system with tick fills.

**E. Trade examples per year (DONE: analysis/output/line-system-trade-examples, #18).** For the gold system on our lines: 2–3 trades a year 2021–2026 on the chart
(win, loss, BE), on line-system-backtest.html. A check of the mechanics, not a test.

**F. Gold forward record, then the lockbox once (FORWARD: arm F1 of `line-system-forward-record`).** Gold is the only market positive after costs (+0.08R, CI crosses 0).
Record it forward with the template as it is (no Asia filter: Asia carries 6% of the gross). Open the lockbox
once, at the end.

## 2a. The 2026-12-17 audit: steps C and D are not done

Re-reviewing #20 with the owner on 2026-12-17, the per-market tables sitting in the two scan folders turned out not to
be results at all (DATA_SPEC §5 #29, `analysis/output/line-system-portfolio-scan/RUN_INVALID.md`):

- The tick engine's **no-tick fallback is the worst-case ordering** (every minute travels to the adverse extreme
  first). It is the honest anti-lookahead bound, but for a fade system with a stop it manufactures losses.
- Both scans ran with the Dukascopy feed unreachable. Nine new futures and all 15 CFDs scored at **0.0% tick
  coverage**; only gold, NQ and EUR/USD had a warm cache, and those three reproduced their banked numbers almost
  exactly while everything else came in 0.3-0.6R a trade lower, uniformly, across every asset class.
- The 20 shuffled-line controls produced nothing, so `fake_p95` was NaN, gate G3 failed silently, and each cell was
  stamped `NULL`.

So "the system loses on ten more markets" was never tested. **Nothing is known about those markets yet.** The guard is
now in code (`MIN_COV`); the re-run needs the laptop (NT8 M1 parquets, numba, and ~15,800 Dukascopy tick-hours).

Until then the picture stands where `line-edge-gold-vs-eur` left it: gold +0.08R net (CI crosses 0), NQ ~0,
EUR/USD -0.27R with no gross edge and costs 2-3x gold's.

## 3. Rules from Jordan that stay on for every run

- His lines only: HL projection up/down, Close+, Close−, at P75 and P90 (8 lines). No OH/OL.
- Target = VWAP. Stop = rolling median MAE per instrument (gold 2m, NQ 2m, 6E 1m). BE optional, trail off.
- Tick fills whenever costs are on; IS and OOS split; every result shown with an equity curve and trade examples.
- Don't overfit: one value per instrument, picked on IS, judged on OOS.

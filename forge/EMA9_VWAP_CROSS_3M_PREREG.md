# ema9-vwap-cross-3m — does the 3-minute 9-EMA × session-VWAP cross make money on US indices after costs?

**Pre-registered 2026-12-16, before any outcome was computed.**

| | |
|---|---|
| ID / ledger id | `ema9-vwap-cross-3m` (one scored question) |
| Branch | `claude/exciting-ritchie-rgofvf` |
| Register row | `plans/RESEARCH_REGISTER.md` → `ema9-vwap-cross-3m` |
| Data | OANDA CFD mid M1 → 3-minute RTH bars for NAS100_USD (NQ), SPX500_USD, US30_USD (DOW), US2000_USD (RUT). Window **2026-07-28 → 2026-12-10**, 95 complete RTH sessions each (`analysis/output/oi-wall-building-forward/_cache/m1_*.parquet`). This is the only intraday cache present in this cloud session: `VolRangeForecaster/data/m1/` and the bid/ask store are absent and OANDA returns "Insufficient authorization" from here, so the window sits entirely **after** the 2026-08-21 lockbox cut (see §7b). |
| Seed | `20261216` (every script in this study) |
| Uncertainty | date-clustered bootstrap, cluster = RTH session date **across all four instruments**, B = 2,000, percentile CI |
| Scripts / outputs | `scripts/ema9-vwap-cross-3m/` → `analysis/output/ema9-vwap-cross-3m/` |
| Harness | own script (`engine.py` + `score.py`): the repo harnesses are built for daily/session bars and level races, not a 3-minute intraday crossover |

## 1. The claim

From a YouTube/Vela clip the owner sent on 2026-12-16, in the narrator's own words:

> "Two hundred and fifty-five thousand dollars in the month of October, using one simple strategy on the three-minute
> time frame. Two indicators: EMA and the VWAP. For EMA settings, set the length to nine and the source to close. For
> VWAP settings, set the anchor period to session and the source to OH four. Entry rules: EMA nine crosses below the
> VWAP. Buy puts. EMA nine crosses above VWAP, buy calls. Exit rules: if candle breaches the EMA nine on the three
> minute time frame, exit your position."

The clip also says the calculation is RTH-only ("we're just gonna click RTH"), shows an unfiltered first backtest of
"forty percent win rate, twenty eight hundred dollar drawdown", then has an AI tool sweep settings until it finds
"1.5x ATR stop, 3R target" on "only thirty-five trades since July".

**Scored claim:** on 3-minute RTH bars, taking the side of the EMA9 × session-VWAP cross and exiting when a candle
closes back through the EMA9 earns a positive net return per trade on US index CFDs, beyond always-long, the mirror
rule and the placebos in §3. Options P&L is not testable here (no 3-minute option chain), so the **underlying
direction is the generous upper bound**: any option expression of the same signal pays a premium spread and theta on
top.

## 2. Why it is not already settled

Nearest Evidence Book entries:

- `ema-regime-line-filter` (**null**, 2026-11-27): 9/20/50 EMA *stacks* on 15m/5m as a filter for trades at the
  forecast lines. That is an EMA regime used as a gate on someone else's entry, not an EMA-vs-VWAP crossover entry,
  and the exit is different. Different question.
- `vwap-stretch-line-touch` (**underpowered**), `fqt-vwap-fade` (**null**), `futures-exhaustion-vwap`
  (**underpowered**), `vwap-extension-fade` (**null**): all four *fade* a stretch back toward VWAP from a line touch.
  This rule is the opposite sign (momentum away from VWAP) and is triggered by the EMA, not by a level touch.
- `beat-the-market-spy` (**validated**) and the futures arm (**underpowered**): the Zarattini noise-band + VWAP rule.
  That rule's VWAP is a stop, its entry is a band breakout, and it is a different instrument/era. It is the nearest
  thing to a positive prior for intraday VWAP momentum on indices, which is a reason to run this, not a reason to
  claim it.
- Misc family precedents (retail playbooks from videos): `daily-open-fib-retest`, `value-migration-nq`,
  `gold-night-range-breakout` — all null. None of them is this rule.

No entry tests an EMA-vs-VWAP crossover as an entry. This is not a re-cut of a banked null.

## 3. Definitions, fixed in advance

- **Bars.** 3-minute bars built from M1 mid OHLC, 09:30–16:00 America/New_York, Mon–Fri, stamped by bar start; 130
  bars per session; a bar's high/low is the max/min of its three M1 highs/lows (owner's "don't trust your own bars"
  rule). Only sessions with all 130 bars are used (95 of 99; the 4 dropped are half-days and the partial 2026-12-10).
- **The setup.** `EMA9` = 9-period EMA of the 3-minute close, re-seeded at each session's first bar (RTH-only, as the
  clip specifies). `VWAP` = cumulative weighted mean of OHLC4 anchored at 09:30. **Our M1 cache has no volume
  column**, so the base arm weights every bar equally (a session TWAP of OHLC4); `V2` below weights by bar range as a
  volume proxy. A cross is `sign(EMA9 − VWAP)` changing between bar *t−1* and bar *t*; side = the new sign (above →
  long, below → short). No entry before bar index 9 (EMA warm-up).
- **Knowable when?** The cross is known only at the **close of bar t**. Headline fill = the **open of bar t+1**
  ("honest"). `V1` below fills at bar t's close ("optimistic"), which is what a chart replay shows and what the clip's
  screenshots show.
- **The exit.** The first bar whose **close** is back through the EMA9 against the position (long: close < EMA9;
  short: close > EMA9), filled at the next bar's open; or the opposite cross (flip); or the 16:00 close, forced flat.
  `V3` below uses the wick reading ("breaches") instead: exit at the EMA9 level the first time the bar trades through it.
- **The outcome.** Net log return per trade in basis points, signed by side, minus a **0.68 bp round-trip spread**
  (`analysis/output/cost-verification/cost_table.json`, OANDA NQ CFD model, 2026-10-25; the same figure is applied to
  all four indices because no bid/ask cache is present here — the breakeven cost is reported so the reader can reprice
  it). Secondary: net bp per session, win rate, hold length, and the cost that would take the rule to zero.
- **Instruments.** NQ, SPX500, DOW, RUT, reported separately and pooled. Not a basket.
- **The controls.**
  - `C1` **mirror**: every signal reversed (must be ≈ −gross; a cost-symmetry check).
  - `C2` **random-side**: the same entry bars and hold lengths, side drawn at random, 500 draws.
  - `C3` **shifted anchor**: the VWAP anchored at a random bar in the first hour instead of 09:30, 500 draws — "is it
    the session anchor, or any cumulative mean?"
  - `C4` **within-session shuffled bars**: the session's 3-minute bar order permuted and the whole rule re-run, 500
    draws — the geometry null (does any EMA-vs-cumulative-mean rule earn this on a path with no intraday structure?).
  - `C5` **always-long benchmark**: long from the 09:33 open to the 16:00 close, same sessions, costs in.
  - `C6` **positive control**: perfect-foresight side on the same entries/exits (plumbing check only).
- **De-clustering.** Trades never overlap within an instrument (one position at a time). Across instruments they
  overlap heavily, which is why the bootstrap clusters by session date.
- **Sample / stability gate.** Chronological halves of the 95 sessions (first 47 / last 48). The clip's own month
  (October 2026) is reported separately, **descriptively**: it is the month the claim came from, so it cannot be a
  pass cell.

## 4. Hypotheses, expectation first

| # | Question | Pre-registered expectation |
|---|---|---|
| a | Pooled net bp per trade, honest fill, base arms, cost ×1 | **No stated expectation.** The rule has never been tested here and the clip is not evidence. Recorded as "unknown, decided by the test" rather than a guess. |
| b | Gross (pre-cost) pooled bp per trade | Unknown. If gross is positive but net is not, that is the "affordable only at zero cost" finding and is reported as such. |
| c | **THE GATE** (all must hold for `VALIDATED`) | (1) pooled net mean > 0 with the 95% date-clustered CI entirely above 0; (2) the real value above the 95th percentile of the `C4` shuffled-bar null; (3) above the 95th percentile of `C3` shifted anchors; (4) both chronological halves positive; (5) at least 3 of 4 instruments positive; (6) still positive at **1.5× cost**. Conjunctive gate → no further Holm correction. |
| d | **THE MIRROR** (`C1`) | Gross mirror ≈ −gross real to within bootstrap error. A mirror that also wins means a cost or accounting fault, and voids the run until fixed. |
| e | Options overlay | Not tested. Any positive underlying result is an **upper bound** on an options version, never a confirmation of the clip's dollar figure. |

## 5. Power — what this design can and cannot find

From the control sample only (random side, same entry bars, matched hold lengths, seed 20261216):

| Cell | Planned n | Outcome SD (control) | Design effect | **MDE** (80% power, α 0.05) | Pass bar | Verdict |
|---|---|---|---|---|---|---|
| Pooled, 4 indices | 1,055 trades (95 sessions × 4) | 15.3 bp / trade | 0.35 (4 correlated indices per session date) | **2.24 bp / trade** | net > 0, CI > 0 | POWERED for the claim |
| NQ alone | 298 | 17.6 | 1.0 | 2.85 bp / trade | — | POWERED only for a large effect |
| SPX500 / DOW / RUT alone | 294 / 235 / 228 | 14.4 / 12.5 / 16.7 | 1.0 | 2.35 / 2.28 / 3.09 | — | per-instrument signs are a gate, not a cell |

Reading of the MDE: the pooled cell can find an edge of about **2.2 bp per trade** (~6 bp per session per
instrument, ~14%/year unlevered at 2.8 trades per session). The clip claims a rule that turned a small account into
$255k in a month; an underlying edge that supports that is far larger than 2.2 bp per trade. So:

- **NULL** is available: pooled net CI **top below +2.24 bp/trade** rules the claim out at this sample size.
- **UNDERPOWERED** if the CI straddles 0 *and* its top is above +2.24 bp/trade.
- A cell that cannot reach its own bar is reported `UNDERPOWERED`, never `null`.

## 6. Multiplicity — how many cells, and the corrected bar

- **Scored cells: one** — pooled net bp per trade, honest fill, base arms (E1 close-through exit, unweighted OHLC4
  VWAP, session-reset EMA9), cost ×1. The gate in §4c is conjunctive, so **no further correction** is applied.
- **Pre-listed variants** (descriptive, each reported with its number, none can create a pass on its own):
  `V1` optimistic fill (bar-t close), `V2` range-weighted VWAP, `V3` wick exit, `V4` EMA carried across sessions,
  `V5` cost ×1.5, `V6` cost ×0 (gross). Six variants + the base = 7 runs of the same rule; best-of-7 on noise is
  ≈ 1.1 SE, which is why only the base cell is scored.
- **Disaggregation cells** (BH q = 0.10, with the chance baseline): 4 instruments × 2 halves = 8. A survivor is a
  candidate for its own prereg, never a result.
- **No parameter sweep.** The clip's own next move was to sweep the chop filter, stop and target until the curve
  looked good; on 95 sessions that is curve-fitting and this study will not do it. The ATR-stop / 3R-target variant
  is **out of scope** and is not run (§7).
- Promotion to anything live would need |t| ≥ 3; nothing here is a promotion candidate in advance.

## 7. What this does NOT test

- **The dollar claim.** No option chain, no account, no sizing: $255k in October is untestable here and no result
  confirms or refutes the P&L figure itself, only whether the underlying signal has a positive expectancy.
- **Options mechanics** — premium spread, theta, strike choice, 0DTE gamma: all out of scope, and all costs the
  underlying number does not carry.
- **The swept version** — ATR stop, R-multiple target, chop filter, daily loss limit. Those are a different, fitted
  strategy; testing them on the same 95 sessions that would also have to judge them is not a test.
- **SPY/QQQ themselves.** We test index CFDs, not the ETFs the clip trades. Tracking differences and ETF-specific
  microstructure are not covered.
- **Other time frames, other EMA lengths, other anchors.** One rule as described.
- **Cause.** A pass would say the rule paid in this window, not why.

## 7b. QA exemptions

**QA exemption:** MISALIGNED (LOCKBOX) — the only intraday price cache present in this cloud session covers
2026-07-26 → 2026-12-10, so every session in this study is after the 2026-08-21 cut. The lockbox
(`forge/LOCKBOX_PROTOCOL.md`) formally guards layers 3, 5 and 6 (the HAR-800 ladder, remaining-travel R3, confidence
M2); this study scores none of them, reads no ladder, forecast or confidence output, and changes no frozen file, so
it cannot inform their one-shot evaluation. Registered before the run, with the window stated in the header.

**QA exemption:** NOT_REPLICATED — a 95-session window cannot carry an independent replication. If the base cell
passes the §4c gate, the result is reported as "passed in this window" and the next step is a pre-registered re-run on
pre-2026-08-21 M1 from the laptop clone, not a validated label.

## 8. What each verdict changes

- **Pass** → ledger entry `ema9-vwap-cross-3m` (domain `misc`, verdict per §4c), a row in `plans/MISC_STUDIES.md`,
  and a pre-registered re-run on pre-2026-08-21 data from the laptop clone before anything is said about tradability.
  Nothing goes live on one 95-session window.
- **Null** → ledger entry with the number and the MDE, a `plans/MISC_STUDIES.md` row, and the desk line becomes "the
  3-minute EMA9 × VWAP cross is a chart-shaped description of a move that has already happened; it does not pay on the
  underlying, so it cannot pay through options". The null is then decomposed (owner's rule): the cross's direction
  call, the hold's gross drift, the exit rule against a fixed time exit, and the cost drag, each against `C4`.
- **Underpowered** → say which number was not excluded, and that the honest route is more history (pre-2026-08-21 M1
  on the laptop, where ten years exist) rather than more variants here.

## Amendments

**A1 — 2026-12-16, POST-HOC (results seen), demotion only.** §5 said a pooled CI top below the MDE (+2.24 bp/trade)
makes the cell `NULL`, while §4c's pass bar is "net > 0, CI above 0". Those two are not the same bar, and the
protocol settles it the strict way: a cell whose interval still contains its own pass bar is **UNDERPOWERED, never
null** (`research-protocol`, "Four verdict words"; `scripts/research_qa.mjs` fires the same outcome mechanically).
The banked word is therefore **UNDERPOWERED**, not NULL. What the run does rule out is stated with it: the CI top is
+0.58 bp/trade, so every edge at or above +0.58 bp per trade is excluded, which is the whole of the size the source
claim would need. The §5 clause is withdrawn as a verdict rule and kept only as the ruled-out region. This amendment
demotes the verdict; it promotes nothing.

---

## RESULTS — run 2026-12-16

*Written to `analysis/output/ema9-vwap-cross-3m/RESULTS.md`. Nothing above this line changes after the run.*

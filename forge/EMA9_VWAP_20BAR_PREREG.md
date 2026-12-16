# ema9-vwap-20bar — the one part of the EMA9 × VWAP cross that survived a decade: does it replicate, and does it pay?

**Pre-registered 2026-12-16, before any outcome on the scored markets was computed.**

| | |
|---|---|
| ID / ledger id | `ema9-vwap-20bar` (two scored questions, Holm over 2) |
| Branch | `main` (laptop clone; the ten-year stores are not in the cloud) |
| Register row | `plans/RESEARCH_REGISTER.md` → `ema9-vwap-20bar` |
| Data | `portfolioBacktest/cache/{de30,uk100}_m1.parquet` through `forge.bars.load_m1`: DE30 3,041,068 M1 rows and UK100 3,100,586, both 2016-01-04 → 2026-12-11, volume > 0 on 100% of minutes. 3-minute bars of each market's **own cash session** (DE30 Xetra 09:00–17:30 Europe/Berlin, UK100 LSE 08:00–16:30 Europe/London, 170 bars each), complete sessions only: **2,770 DE30 and 2,731 UK100**. Secondary: `{nq,spx500,us30,us2000}_m1.parquet`, **2026-07-27 → 2026-12-11** only. |
| Seed | `20261216` |
| Uncertainty | date-clustered bootstrap, cluster = cash-session date across every instrument, B = 2,000, percentile CI |
| Scripts / outputs | `scripts/ema9-vwap-cross-3m/{engine,core,study}.py` (the rule, unchanged) + `scripts/ema9-vwap-20bar/run.py` → `analysis/output/ema9-vwap-20bar/` |
| Harness | own script, the family's shared rule code with a session table (`engine.SESSIONS`) |

## 1. What is being tested, and where it came from

`ema9-vwap-cross-3m-oot` (NULL, powered, 2026-12-16) decomposed its own null and found exactly one part that survived
ten years: **the direction of the cross, held 20 bars (60 minutes), gross**.

> +0.703 bp per cross [+0.184, +1.222], n 25,732, above all 20 shuffled-bar passes (mean −0.019, sd 0.173),
> hit rate 50.5% — and **+0.023 bp net** [−0.496, +0.542] at the 0.68 bp NQ round trip.

That number was measured on NQ / SPX500 / DOW / RUT over 2016-01-04 → 2026-07-24, after looking at five horizons on
that same window. It is a decomposition cell: it chose its horizon from the data it was measured on, so it cannot be
its own confirmation. This study asks the two questions it leaves open, **on markets the cell has never touched**:

- **Q1 — is the tilt real?** Does the same 20-bar direction tilt appear on DE30 and UK100, gross, over their own ten
  years and their own cash sessions?
- **Q2 — does it pay?** Is it positive **after costs** on those markets, with a CI above zero?

The owner asked for this directly (2026-12-16, "test the 20-bar direction cell with a proper prereg").

## 2. Why it is not already settled

- `ema9-vwap-cross-3m-oot` (**NULL, powered**) and `ema9-vwap-cross-3m` (**UNDERPOWERED**) scored the *rule* — cross in,
  close back through the EMA9 out. Both are closed. This scores a different exit (a fixed 20-bar hold) on markets
  neither study read. It is **not** a re-cut of either null: a null's decomposition candidate tested on fresh markets is
  the step both preregs registered as the only way to reopen it (§8 of each).
- Nothing in the Evidence Book tests a fixed-horizon hold from an EMA × VWAP cross. The nearest entries remain the four
  VWAP-*fade* nulls, `ema-regime-line-filter` (EMA stacks as a gate, null) and `beat-the-market-spy` (validated, a
  different rule: noise-band entry with VWAP as a stop).
- DE30 and UK100 appear in `pa-bias-model` (index step-aside filter) and the market-stats family, never with this rule.

## 3. Definitions, fixed in advance

The rule code is the family's, unchanged (`engine.py`, `core.py`, `study.py`). What is fixed here:

- **Bars.** 3-minute bars of the market's own cash session, stamped by bar start in the market's own clock, built from
  M1 with `high` = max of the three M1 highs and `low` = min of the three M1 lows (owner's 2026-12-13 rule). Only
  sessions with all 170 bars are scored. **Nothing in the scored cells reads a high or a low** — entries and exits are
  bar opens and closes — so the bar-build risk is disclosed and does not touch the verdict.
- **Signal.** EMA9 of the close (α = 0.2, session-reset) against the session VWAP of OHLC4 weighted by the bar's summed
  M1 volume. A cross is a change in the sign of (EMA9 − VWAP) at bar `t`, `t ≥ 9`.
- **Trade.** Side = the new sign. **Entry = the open of bar `t+1`** (honest fill; no decision uses the signal bar's
  close). **Exit = the close of bar `t+20`**, or the session's last close if that falls past it. Every cross is its own
  trade and overlaps are allowed, which is exactly the cell as measured; the one-position-at-a-time version is V1.
- **Costs.** Round trip in % of price, from `scripts/market-stats/playbook.py` `COST_EST_PCT` (Dec-2026 OANDA typical
  quotes): **DE30 0.70 bp, UK100 1.20 bp**; for the secondary strip NQ 0.68, SPX500 0.80, US30 0.60, US2000 1.30.
  Per instrument, not pooled — stricter than the banked runs, which charged every US index NQ's 0.68.
- **Controls** (all six of the family, plus one new one, all computed and all enforced):
  C1 mirror · C2 random side on the same entries · C3 VWAP anchor shifted to a random bar in the first hour ·
  C4 within-session shuffled bars · C5 always-long over the same session · C6 perfect foresight ·
  **C7 slot-demeaned returns**: each 20-bar forward return has the mean forward return of that instrument and that
  slot, across all sessions, subtracted. This asks whether the tilt is the signal or just the market's own
  time-of-day drift at the hours when crosses happen. 500 draws for the randomised controls.
- **Window.** The full span of each store. The owner's standing rule is that analysis shows all data (no sealed
  periods); the lockbox cut does not apply because nothing scored here is a lockbox layer and these markets were never
  used to build the cell.

## 4. Hypotheses, expectation first

| # | Question | Pre-registered expectation |
|---|---|---|
| **Q1** | Pooled **gross** bp per cross, 20-bar hold, DE30 + UK100 | **Unknown, decided by the test.** In sample it was +0.703 bp [+0.184, +1.222] on four US indices. If the mechanism is real it should appear here at a similar size; if it was the best of five horizons on one window, it will not. |
| **Q2** | Pooled **net** bp per cross, same cells, per-instrument costs | **Expected to fail, and said so before the run.** The measured tilt (+0.70 bp) is *below* the pooled DE30/UK100 round trip (≈ 0.95 bp). Unless the gross tilt is materially larger on these markets, Q2 cannot pass. It is scored anyway because "does it pay" is the question that matters, and because stating the arithmetic in advance stops a later rescue. |
| **Q1 GATE** | all must hold | (1) gross CI entirely above 0; (2) above the C4 shuffled-bar p95; (3) above the C3 shifted-anchor p95; (4) **above the C7 slot-demeaned value's own CI floor** — i.e. the tilt survives removing time-of-day drift, with its demeaned CI still above 0; (5) both halves positive; (6) **both** instruments positive; (7) a majority of calendar years positive. |
| **Q2 GATE** | all must hold | Q1's gate, **and** net CI entirely above 0, **and** still positive at 1.5× cost. |
| d | **THE MIRROR** (C1) | Gross mirror = −gross real to bootstrap error. Anything else voids the run until fixed. |
| e | Secondary, descriptive | The US out-of-time strip (2026-07-27 → 2026-12-11, real volume, per-instrument costs): the same cells, reported with their CIs, **never scored** — ~1,100 crosses cannot carry a verdict (MDE ≈ 2.7 bp). Reported because it is the only fresh *time* available for the markets the cell came from. |
| f | Options overlay | Still not tested; the underlying is the generous upper bound, as in both earlier preregs. |

## 5. Power — what this design can and cannot find

Control sample measured before the run (the **unsigned** 20-bar move from the rule's own entries: it carries no side,
so it is no outcome): DE30 9,301 crosses over 2,770 sessions, SD 20.73 bp; UK100 9,100 over 2,731 sessions, SD 16.40 bp.
Pooled **n ≈ 18,401 crosses**, SD ≈ 18.8 bp, ≈ 3.35 crosses per session per instrument.

| Cell | n | Outcome SD | Design effect | **MDE** (80% power, α 0.05) | Pass bar | Verdict rule |
|---|---|---|---|---|---|---|
| Q1 gross, DE30 + UK100 | ≈ 18,400 | 18.8 bp | 0.35 | **≈ 0.66 bp / cross** | gross > 0, CI above 0 | POWERED for the in-sample size (+0.70), not for half of it |
| Q2 net, same | ≈ 18,400 | 18.8 bp | 0.35 | **≈ 0.66 bp / cross** | net > 0, CI above 0 | as above |

- **MDE** = `2.8 × SD / √(n × deff)`, recomputed from the realised n and SD and written to `results.json`.
- **deff 0.35** is the figure the banked run used for four correlated indices a date. For two markets it is
  conservative (fewer correlated rows a date means more information per row, i.e. a smaller true MDE), so the bar this
  study must clear is, if anything, too high. The realised clustered-to-iid SE ratio is reported descriptively.
- **This is the honest limit:** the design can see the effect at the size it was measured at, and cannot see it at half
  that size. A CI that contains both 0 and +0.70 is **UNDERPOWERED**, not NULL, and will be reported that way — the
  same mistake was already made once in this family and corrected by amendment (`ema9-vwap-cross-3m` A1).
- `NULL` requires the CI top below the pass bar. `VALIDATED` requires the whole gate.

## 6. Multiplicity — how many cells, and the corrected bar

- **Scored cells: two** (Q1 gross, Q2 net), **Holm over 2**: the smaller p must clear 0.025, the larger 0.05. Each is
  also a conjunctive gate, so no further correction inside a cell.
- **No horizon sweep.** The horizon is **20 bars and only 20 bars**, because that is the cell being tested. Testing
  5 / 10 / 40 again would re-open the selection this study exists to settle. If 20 fails, the answer is that the cell
  did not replicate — not that another horizon might.
- **Pre-listed variants** (descriptive, never scored): V1 one position at a time · V2 TWAP VWAP · V3 optimistic fill ·
  V4 continuous EMA · V5 cost ×1.5 · V6 gross at zero cost · V7 exit at the 20th bar's **open** instead of its close ·
  V8 cost ×3.
- **Disaggregation**: 2 instruments × 2 halves + one row per calendar year, at BH q = 0.10 with the chance baseline.
  A survivor is a candidate for its own prereg, never a result.
- Promotion to anything live would still need |t| ≥ 3 **and** a forward record (step 7), never a ten-year pass alone.

## 7. What this does NOT test

- **The original clip's rule**, which is closed (NULL, powered). This is its decomposition cell, not the system.
- **US markets as a verdict.** NQ / SPX500 / DOW / RUT over 2016 → 2026-07-24 is where the cell was found: it is
  reported here as the reference number, never as evidence.
- **Options**, the dollar claim, and any swept stop or target.
- **Tick volume ≠ exchange volume.** A broker CFD feed's volume is a tick count — the volume a retail chart shows,
  which is the construction being tested, not a futures desk's VWAP.
- **Cost as a measured bid/ask path.** The costs are the repo's per-instrument estimates with ×1.5 and ×3
  sensitivities and the breakeven cost printed, so a reader can reprice it. OANDA's early-decade spreads were wider
  (1.5–3.7× the Dec-2026 figure on 2012-15 data, per `market-stats-pd-break-oot`), which makes Q2 harder, not easier.
- **Cause.** A pass says the tilt was there in those years and those markets, not why.

## 7b. QA exemptions

**None expected.** The scored window runs to 2026-12-11, past the 2026-08-21 lockbox cut, which the owner's standing
rule ("analysis shows all data", 2026-12) permits and which this prereg registers here, before the run:

**QA exemption:** MISALIGNED — owner rule "analysis shows all data" (2026-12): DE30 and UK100 were never used to build
the cell, so no lockbox layer and no earlier fit can leak across the cut; sealing a period here would only cost power.

**QA exemption:** NOT_REPLICATED — this study *is* the replication of a decomposition cell on fresh markets; it cannot
also carry a replication of itself. A pass's confirmation is the forward record in step 7, not a second window.

## 8. What each verdict changes

- **Q1 passes, Q2 fails** (the arithmetic's expectation) → the honest line becomes "there is a small, real directional
  tilt in the hour after an EMA9 × VWAP cross, and it is smaller than the spread on every market we can trade" — the
  cell is banked as a measured tilt, the family stays closed for trading, and the only live step worth taking is a
  cost-free expression (futures, where the round trip is ~0.2 bp) **under its own prereg**.
- **Both pass** → `VALIDATED` on this sample only. The desk may say "validated in sample"; the next step is step 7, a
  frozen forward record on DE30, UK100 **and** a US market, with the rule and horizon fixed. No live size before it.
- **Q1 fails with the CI top below 0** → `NULL`: the decomposition cell was the best of five horizons on one window and
  does not exist elsewhere. The family closes completely and the Evidence Book entry for `-oot` is amended to say so.
- **Q1's CI contains 0 and +0.70** → `UNDERPOWERED`, stated as "we could not see an effect this size on these markets",
  with the number that was not excluded. There is no more ten-year index M1 to add, so the next route would be
  futures M1 or a forward record, not another window.

---

## RESULTS — run <YYYY-MM-DD>

*Written to `analysis/output/ema9-vwap-20bar/RESULTS.md`. Nothing above this line changes after the run.*

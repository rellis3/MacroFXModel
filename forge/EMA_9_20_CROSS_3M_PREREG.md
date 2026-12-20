# ema-9-20-cross-3m — does the plain 9/20 EMA cross on 3-minute RTH bars pay on US indices after costs?

**Pre-registered 2026-12-19, before any outcome was computed.**

| | |
|---|---|
| ID / ledger ids | `ema-9-20-cross-3m` — **two scored cells**, `E1` (reverse on the opposite cross) and `E2` (the clip's close-through-EMA9 exit), Holm over the two |
| Branch | `claude/exciting-ritchie-rgofvf` (restarted from `main` at `80e07095` after PR #1825 merged) |
| Register row | `plans/RESEARCH_REGISTER.md` → `ema-9-20-cross-3m` |
| Data | OANDA CFD mid M1 → 3-minute RTH bars, NAS100_USD (NQ), SPX500_USD, US30_USD (DOW), US2000_USD (RUT). Window **2026-07-28 → 2026-12-09**, 94 complete RTH sessions each (`analysis/output/oi-wall-building-forward/_cache/m1_*.parquet`; each instrument's first session is dropped because the carried EMAs are cold there). Still the only intraday cache in this cloud session; `portfolioBacktest/cache/` and `VolRangeForecaster/data/m1/` are absent and OANDA answers "Insufficient authorization" from here. The ten-year confirmation is registered separately as `ema-9-20-cross-3m-oot` and runs on the laptop. |
| Seed | `20261219` |
| Uncertainty | date-clustered bootstrap, cluster = RTH session date across all four instruments, B = 2,000, percentile CI |
| Scripts / outputs | `scripts/ema-9-20-cross-3m/run.py` (rule, bootstrap and summary imported from `scripts/ema9-vwap-cross-3m/{core,study,engine}.py` — one implementation for the family, extended with an EMA-pair arm and an always-in exit) → `analysis/output/ema-9-20-cross-3m/` |
| Harness | own script, the family's shared one |

## 1. The claim

The owner asked for this on 2026-12-19 ("test the 9/20 ema cross too"), after checking whether the Vela clip
(`ema9-vwap-cross-3m`) had a second EMA. It does not — the clip's cross is EMA9 against the session VWAP — so this is
the adjacent question the owner's instinct pointed at, and the one most retail "EMA crossover" material actually
describes:

> On a 3-minute chart, go long when the 9-period EMA of the close crosses above the 20-period EMA, and short when it
> crosses below.

Nobody has claimed a dollar figure for this one. There is no source promise to test, only the rule.

## 2. Why it is not already settled

- `ema9-vwap-cross-3m` (**underpowered**, 2026-12-16) and `ema9-vwap-cross-3m-oot` (**null**, 25,732 trades over
  2016-01 → 2026-07, real volume VWAP: gross **+0.034 bp**, net −0.646 [−1.023, −0.253], gate 0/7). That rule is dead.
  Its slow line is a session VWAP, not an EMA: a VWAP is anchored and path-weighted, an EMA20 is a rolling filter, and
  they cross at different times. Different slow line, different question — **not** a re-cut of that null.
- `ema-regime-line-filter` (**null**, 2026-11-27): 9/20/50 EMA *stacks* on 15m and 5m used as a gate on trades at the
  forecast lines. A regime filter on someone else's entry, on other time frames, with another exit. It is the nearest
  entry in the book and it does not answer whether the 9/20 cross is itself a tradable entry on 3-minute bars.
- The VWAP-fade family (`vwap-stretch-line-touch`, `fqt-vwap-fade`, `futures-exhaustion-vwap`, `vwap-extension-fade`)
  is all fades toward VWAP from a level touch — the opposite sign and a different trigger.
- Honest prior from inside this family, stated as data and not as a forecast: the EMA9 × VWAP cross earned **gross
  zero** over a decade. A 9/20 cross is a different filter pair, and the test decides.

## 3. Definitions, fixed in advance

Same bars and same accounting as `forge/EMA9_VWAP_CROSS_3M_PREREG.md` §3 — 3-minute bars from M1 mid OHLC,
09:30–16:00 America/New_York, complete sessions only, a bar's high/low the max/min of its three M1 highs/lows, honest
next-bar-open fills, 0.68 bp round-trip cost (`analysis/output/cost-verification/cost_table.json`), date-clustered
bootstrap — with these differences, all registered here:

- **The setup.** `EMA9` and `EMA20` of the 3-minute close. A cross is `sign(EMA9 − EMA20)` changing between bar *t−1*
  and bar *t*; side = the new sign. Known only at the **close of bar t**, filled at the **open of bar t+1**.
- **EMA continuity.** Base arm carries both EMAs across sessions over the continuous RTH bar series, because that is
  what a 3-minute chart set to RTH actually computes; each instrument's **first session is dropped** (cold EMAs) and
  entries are allowed from the second bar onward. `V2` below re-seeds both EMAs at each session open (the clip's
  RTH-only convention) and blocks the first 20 bars.
- **The two exits, both scored.**
  - **E1 (base ordering: always-in).** No exit of its own: the position reverses on the opposite cross and is flat at
    the 16:00 close. This is the plain moving-average crossover system.
  - **E2 (the clip's exit, grafted on).** Exit when a candle **closes** back through the EMA9 against the position,
    filled at the next bar's open; then wait for the next cross. Flat at 16:00.
  Both are registered as scored cells, because the owner's question ("test the 9/20 cross") does not say which exit
  and both readings are common. Holm at α = 0.05 over the two.
- **Instruments.** NQ, SPX500, DOW, RUT, reported separately and pooled. Not a basket.
- **The controls.**
  - `C1` **mirror**: every signal reversed (must be ≈ −gross).
  - `C2` **random side**: same entry bars and holds, side drawn at random, 500 draws.
  - `C3` **random EMA pair**: the same rule with the lengths drawn at random (fast 3–30, slow fast+1–60), 500 draws.
    This is the control that matters here — **is 9/20 special, or is any EMA pair the same?**
  - `C4` **within-session shuffled bars**, 500 draws: the geometry null.
  - `C5` **always-long benchmark** (09:33 open → 16:00 close), costs in.
  - `C6` **perfect foresight** on the same entries/exits: the plumbing check.
- **De-clustering.** One position at a time per instrument; the bootstrap clusters by session date across instruments.
- **Sample / stability gate.** Chronological halves of the 94 sessions.

## 4. Hypotheses, expectation first

| # | Question | Pre-registered expectation |
|---|---|---|
| a | E1 pooled net bp per trade, cost ×1 | **No stated expectation.** Recorded as "unknown, decided by the test". |
| b | E2 pooled net bp per trade, cost ×1 | Same. |
| c | Is 9/20 special among EMA pairs (`C3`)? | No expectation stated; the percentile is reported either way. |
| d | **THE GATE** (all must hold, per cell) | (1) pooled net CI entirely above 0; (2) above the `C4` shuffled-bar p95; (3) above the `C3` random-EMA-pair p95; (4) both halves positive; (5) ≥ 3 of 4 instruments positive; (6) positive at 1.5× cost; **and** (7) Holm-significant across the two scored cells. Conjunctive within a cell. |
| e | **THE MIRROR** (`C1`) | Gross mirror = −gross real to bootstrap error. Anything else voids the run until fixed. |
| f | Relationship to the VWAP rule | Reported, not scored: the share of 9/20 crosses that fall within ±2 bars of an EMA9 × VWAP cross on the same session, so the reader can see how far apart the two rules actually are. |

## 5. Power — what this design can and cannot find

From the control sample only (the unsigned move of the rule's own entries, which carries no side and so no outcome),
measured on this window before registering:

| Cell | Planned n | Outcome SD (control) | Design effect | **MDE** (80% power, α 0.05) | Pass bar | Verdict |
|---|---|---|---|---|---|---|
| E1 reverse-on-cross, pooled | 1,985 trades (94 sessions × 4) | 22.8 bp | 0.35 | **2.42 bp / trade** | net > 0, CI above 0 | POWERED only for a large effect |
| E2 clip exit, pooled | 1,985 | 15.3 bp | 0.35 | **1.63 bp / trade** | net > 0, CI above 0 | POWERED only for a large effect |
| Per instrument (≈ 496 each) | 496 | 12–23 | 1.0 | 3.2–6.4 bp | — | a gate, not a cell |

- **MDE** = `2.8 × SD / √(n × deff)`. E1 holds 17.8 bars on average against E2's 6.5, which is why its SD is larger
  and its MDE worse: an always-in rule carries more variance per trade.
- **What this window can and cannot do.** It can exclude an edge of about 2.4 bp (E1) or 1.6 bp (E2) per trade. It
  **cannot** reach a `NULL` unless the CI top falls below zero; a mean near zero with a CI spanning it is
  `UNDERPOWERED`, as it was for `ema9-vwap-cross-3m`, and that is recorded, not re-narrated.
- **The decisive run is the ten-year one** (`ema-9-20-cross-3m-oot`, registered in the same push): ≈ 50,000 trades,
  MDE ≈ 0.5 bp, below the round-trip cost. It needs the laptop clone.

## 6. Multiplicity — how many cells, and the corrected bar

- **Scored cells: two** (E1, E2). **Holm at α = 0.05** over the two, p-values from the bootstrap interval via
  `pFromCI` (normal approximation), stated as such. Each cell must additionally clear its own conjunctive gate.
- **Pre-listed variants** (descriptive, no cell can pass on a variant): `V1` optimistic fill, `V2` session-reset EMAs,
  `V3` wick exit (E2 only), `V4` cost ×1.5, `V5` cost ×3, `V6` zero cost.
- **Disaggregation cells**: 4 instruments × 2 halves × 2 exits = 16, at BH q = 0.10 with the chance baseline. A
  survivor is a candidate for its own prereg, never a result.
- **No length sweep.** 9 and 20 are fixed. `C3` draws random pairs as a *control*, and no pair it finds may be
  promoted to a result — that is what a sweep would be, and the clip's own AI sweep is the behaviour this study will
  not copy.
- Promotion to anything live would need |t| ≥ 3.

## 7. What this does NOT test

- **Options.** No chain, no premium, no theta: as with the clip's rule, the underlying direction is the generous
  upper bound for any options expression.
- **Other lengths, other time frames, other sessions.** 9 and 20 on 3-minute RTH bars only. `C3` is a control, not a
  search for a better pair.
- **Stops, targets, filters, sizing.** No ATR stop, no R-target, no chop filter, no daily loss limit. A rule that
  needs those is a different, fitted strategy.
- **The early years.** This window is four months; execution costs in other regimes are untested here (V5 is the
  sensitivity, not a measurement).
- **Cause.** A pass would say the rule paid in this window, not why.

## 7b. QA exemptions

**QA exemption:** MISALIGNED (LOCKBOX) — the only intraday cache in this cloud session covers 2026-07-26 →
2026-12-10, so every scored session is after the 2026-08-21 cut. The lockbox (`forge/LOCKBOX_PROTOCOL.md`) guards
layers 3, 5 and 6 (HAR-800 ladder, remaining-travel R3, confidence M2); this study scores none of them, reads no
ladder, forecast or confidence output, and changes no frozen file. Same exemption, same reason, as
`ema9-vwap-cross-3m`.

**QA exemption:** NOT_REPLICATED — 94 sessions cannot carry an independent replication. The replication is
`ema-9-20-cross-3m-oot` on the ten-year store, registered in the same push and run on the laptop.

## 8. What each verdict changes

- **Pass (either cell)** → ledger entry, a `plans/MISC_STUDIES.md` row, and the next step is the ten-year run before
  anything is said about tradability. Nothing goes live on 94 sessions, and a pass that `C3` shows any random EMA pair
  matches is reported as "EMA crossing works here, 9/20 is not special", not as a 9/20 result.
- **Null** → ledger entry with the number and the MDE; the desk line becomes "the 9/20 EMA cross on 3-minute index
  bars is a description of a move already made, like the EMA9 × VWAP cross before it", and the null is decomposed
  (the direction call at fixed horizons, the exit against fixed time exits, the cost drag, each against `C4`).
- **Underpowered** → say which number was not excluded, and run the ten-year arm rather than more variants here.

## Amendments

**A1 — 2026-12-19, POST-HOC (results seen), describes only.** An independent `bug-audit` pass over the code, the data
and §3 of this prereg (briefed without the result) found five implementation faults. All are fixed and the study was
re-run; **no definition, gate, control or verdict word in this document changes**, and the figures moved in the third
decimal (n 1,985 → 1,978; E1 net −1.173 → −1.160; E2 −0.779 → −0.747). Full table in
`analysis/output/ema-9-20-cross-3m/RESULTS.md`, "Faults found after the first run". In brief:

1. **F1** — the runner dropped each instrument's first session *before* the EMA recursion, so the first **scored**
   session was cold and printed a spurious cross at its second bar. §3's drop is now implemented as a warm-up session
   (`warm_sessions=1`), which is what §3 intended.
2. **F2** — `decide()` enforced gate keys `1_`–`6_` only, so `7_holm` here (and `8_majority_of_years_positive` on the
   ten-year path) were computed, printed and never enforced, against the owner's 2026-12-13 rule. Now every numbered
   gate is enforced and the list of enforced gates is written into `results.json`. A sweep of every `results.json` in
   the repo confirms no banked verdict was affected.
3. **F3** — the wick exit fills at the EMA value, knowable only at that bar's close: in-bar lookahead. It is a
   descriptive variant (§6 `V3`), no scored cell reads it; it is now named `V3_wick_exit_optimistic` and joined by an
   honest next-bar-open sibling.
4. **F4** — §3's `C1` was implemented as a negated PnL column and `C6` as `|gross|`, so neither could fail the check
   §4e asks of it. `C1` is now a genuine reversed-signal re-run, which is also what revealed that E2's true mirror
   loses gross (−0.162). `C6` is labelled tautological.
5. **F5** — an "implied design effect" added while fixing the audit's power point was mis-scaled by the MDE's 2.8
   factor; removed in favour of reporting the bootstrap SE directly.

This amendment records faults and corrected figures. It promotes nothing: every gate that failed before still fails,
and the realised-SE MDE it adds (2.59 bp for E1 against the registered 2.42) makes the design's reach *worse*, not
better.

---

## RESULTS — run 2026-12-19

*Written to `analysis/output/ema-9-20-cross-3m/RESULTS.md`. Nothing above this line changes after the run.*

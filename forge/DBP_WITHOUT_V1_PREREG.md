# dbp-without-v1 — does Bias V1, used as the Desk Bias Process's gate, make the process better or worse?

**Pre-registered 2026-12-06, before any outcome was computed.**

| | |
|---|---|
| ID / ledger id | `dbp-without-v1` (primary), `dbp-without-v1-h2h` (secondary A vs B), `dbp-without-v1-bumps` (conviction parts) |
| Branch | `research/dbp-without-v1` |
| Register row | `plans/RESEARCH_REGISTER.md` → `dbp-without-v1` |
| Data | the 13 `PROCESS_MARKETS` (EURUSD GBPUSD USDJPY AUDUSD NZDUSD USDCAD USDCHF GBPJPY EURJPY GOLD NQ SPX500 US30). OANDA mid W / D (London-midnight alignment, as live) / H4 / H1 candles and M15 bid/ask/mid candles, fetched read-only through `js/core/oanda.js` from 2008-06; issue dates every London weekday **2010-01-04 → 2026-10-16** (the last date the engine's macro inputs are current: feature store to 2026-10-15, COT to 2026-10-20). Outcomes run on all price data to the latest bar. No sealed holdout (owner rule: analysis shows all data). |
| Seed | `20261117` — the seed of `js/deskBiasH2H.js` (`SEED`, `BOOT_B` = 2000), used everywhere so the A vs B table matches the live head to head's statistics exactly |
| Uncertainty | day-cluster bootstrap (`dayBoot` logic: resample London dates with replacement), B = 2000; robustness: 21-weekday block bootstrap |
| Scripts / outputs | `scripts/dbp-without-v1/` → `analysis/output/dbp-without-v1/` |
| Harness | own scripts. The DBP layers and call come from `js/deskBiasProcess.js` (imported, not ported); V1 from `js/biasEngine.js` through `scripts/bias-engine-backtest/run_engine.mjs` (imported); trade rule, outcomes and bootstrap from `js/deskBiasH2H.js` (imported). Nothing live is changed. |

## 1. The claim (required)

`systemCall` in `js/deskBiasProcess.js` (spec `plans/DESK_BIAS_PROCESS_SPEC.md`) only calls a side when Bias V1's
macro side (the engine's market score with its trend driver taken out, |s| ≥ 0.3, coverage ≥ 0.5) **agrees** with the
price-structure side (D1 EMA20 slope confirmed by H4 or by the break of the last confirmed D1 swing). V1 also adds
conviction: +1 when |score| ≥ 0.8, +1 when its risk score R puts the regime behind the side, −1 when its COT
positioning driver is crowded on the same side. The implied claim: **structure calls that V1 agrees with are better
than structure calls it disagrees with, or has no view on.** If V1 adds nothing, the owner retires V1.

## 2. Why it is not already settled (required)

- `bias-engine-backtest-*` (BANKED, UNDERPOWERED all horizons; FX 20 d leans the wrong way): V1 **alone** as a
  direction call from 07:00. It does not test V1 as a **filter on a structure call**, which is the job it has in the DBP.
- `bias-day-trade-*` (BANKED NULL): V1 alone and the h4 trend alone traded from 00:00; "V1 + h4 agree" was left as a
  candidate only. The DBP's structure side is a different rule (D1 slope confirmed by H4 or the break of structure, at
  06:00) and the DBP's macro side drops the trend driver; neither was tested.
- `mtf-structure` (BANKED UNDERPOWERED): multi-timeframe structure alone, no macro gate.
- The live head to head (`scripts/bias-scoreboard/h2h.mjs`) has ~3 weeks of forward record: far too short.
This is the conditional question (structure-call quality given V1's relation), not a re-run of V1-alone.

## 3. Definitions, fixed in advance (required)

**Issue.** Every London weekday D, issue time T = 06:00 London (the DBP's issue). V1 is rebuilt for D at **05:30 London**
(its live issue window opens 05:30) with the live engine functions (`run_engine.mjs` → `buildBiasRecord`), on the same
point-in-time inputs as the banked `bias-engine-backtest` (2y-yield policy proxy with publication lags, first-print short
rates, US real yield, DFII10, VIX / VIX3M, HY OAS from 2023-10, COT with Friday release), except the engine's price bars,
which now come from OANDA D (London alignment) and H4 candles as the live gather reads them (the banked rebuild used
NY-close daily closes and no H4 before 2016). The full per-date engine record (currencies' drivers incl. trend,
positioning and data, risk score and coverage, markets) is dumped as JSONL by a new `--jsonl` option; the existing CSV is
unchanged.

**The layers** are `buildLayers` from `js/deskBiasProcess.js`, called with: `asOf` = T; `engine` = that day's rebuilt V1
record; `prices` = { w1: 60 W, d1: 300 D, h4: 120 H4, h1: 30 H1 } OANDA mid candles ending at the last bar opened
before T (the live counts; `closedBars` drops anything not closed by T); `calendar` = the tier-1 history (below);
`vol` = null (no vol-line history: σ_day falls back to the realised 20-day σ, as the live code does when the vol line is
missing); `todayRange` = null (only affects the range layer, which no arm uses for direction).

**Calendar (event layer).** No single point-in-time tier-1 calendar spans 2010-2026. Used, for every arm alike:
ForexFactory repaired history (`forge/ff_calendar.load_repaired`, `impact == 'high'`, real times only, placeholder rows
dropped) to 2025-04-07; `calendar_events.csv` `impact == 'Major'` 2025-04-08 → 2026-07-02; `calendar_events_nasdaq.csv`
`impact == 'Major'` after. `coversFrom` = the Sunday of D's week, as live (the live FF "this week" feed). The event gate
(PRE-EVENT → Neutral) is applied identically to all three arms, so it cannot bias A vs B. Sensitivity (descriptive): all
arms with no event gate.

**The three arms** (same rows, same day, same market):
- **Arm A — DBP as live:** `systemCall(layers)`. Side = A's direction; invalidation = `invalidationOf(dir, structure, range)`.
- **Arm B — structure only:** event state unknown or PRE-EVENT → Neutral (as A); else side = `layers.structure.side`
  (Neutral when none). Same `invalidationOf`.
- **Arm C — control, V1 macro side alone:** same event gate; side = `layers.macro.side`. Same `invalidationOf`.

**V1 relation** on each of B's called rows: **agree** (macro side = B side; these are exactly A's called rows),
**disagree** (macro side = −B side), **none** (macro side null: |s| < 0.3, coverage < 0.5, or no score).

**Outcomes** (prices: OANDA M15 candles, mid OHLC, `sp` = ask close − bid close, imported functions):
- **Hit to 21:00 London (d21)** and **to 07:00 London next weekday (n07)**: `callOutcome` from `js/deskBiasH2H.js`
  (mid at T vs mid at the end; a bar must close within 15 min of each time).
- **B0** (point-in-time base rate): for market m and target t, the share of up-moves over the previous up to 750
  weekdays whose end time is before T (needs ≥ 250, else 0.5). Hit excess = hit − (p_up if long, 1 − p_up if short).
- **Net R per call (the primary R):** a one-day trade per called row through the imported `tradeRule`: enter at T at the
  mid, stop at the row's invalidation when on the losing side of entry, else 1 σ_day; exit at the stop (or the bar's open
  on a gap) or at 21:00 London that day (a Neutral call at 21:00 fed to `tradeRule`); cost = half the bar's own spread at
  entry and exit (a market's median spread only where a bar has none). R in units of the entry-to-stop distance.
- **Trade-rule R (secondary H2H):** `headToHead` from `js/deskBiasH2H.js` on each arm's full daily sequence (hold while
  the side repeats, exit on flip / Neutral at the next issue, at the stop, or Friday 21:00 London).

**Groups:** FX (9 pairs), gold, indices (NQ, SPX500, US30), pooled (all 13).

**Sample halves:** issue dates before / on-or-after 2018-05-25 (the window's date midpoint).

## 4. Hypotheses, expectation first (required)

| # | Question | Pre-registered expectation |
|---|---|---|
| H1 (primary) | On B's called rows, pooled: is net R per call higher when V1 agrees than when it disagrees? Δ = mean net R(agree) − mean net R(disagree) | **Null** (V1 alone has no skill; a filter with no skill adds nothing). Size ~0 |
| H1b | agree vs none (net R), and the d21 / n07 hit-excess differences agree − disagree and agree − none | Null |
| **THE GATE** | **V1 stays** if, pooled: (1) Δ > 0 with its 95% day-cluster CI excluding 0; (2) agree − none net R > 0 (point estimate); (3) Δ has the same sign in both halves; (4) Δ is above the 95th percentile of the block placebo (V1 macro sides moved in 21-weekday blocks, the same shift for every market, 500 draws); (5) d21 hit-excess difference agree − disagree > 0. All five → V1 adds value to the DBP (VALIDATED). | |
| **THE MIRROR** | If Δ < 0 with its CI excluding 0, V1's gate is **harmful** (it removes the better structure calls) | |
| S1 (secondary) | A vs B head to head on the same days, `headToHead` trade rule: net R per trade (CI), hit d21 / n07 vs B0 | descriptive; expect A ≈ B per trade, A trades less |
| S2 (bumps) | On B's rows: (a) |score| ≥ 0.8 among agree rows vs agree rows below 0.8; (b) regime supports B's side vs not; (c) COT crowded on B's side vs not — differences in net R and d21 hit excess | Null each |
| S3 (control) | Arm C alone: hit excess and net R per call | Null (as the banked V1 backtest) |

**Decision rule in plain words:** *V1 stays in the DBP only if, pooled over all 13 markets, structure calls that V1
agrees with earn more net R per call than structure calls it disagrees with, by a 95% interval that excludes zero,
and that edge holds in both halves of 2010-2026, beats a shuffled-V1 placebo, and also shows in the hit rate. Otherwise
V1 adds nothing to the DBP and can be retired.*

## 5. Power — what this design can and cannot find (required)

Planned n (from the structure layer alone, no outcome touched; filled in RESULTS from the built rows): B's called rows
~35-45% of ~54,000 market-days; agree / disagree / none roughly a third each, ~5,000-8,000 rows per relation pooled.
The MDE of Δ is computed in RESULTS as 2.8 × the bootstrap SE of Δ (80% power, α = 0.05 two-sided). **Useful bar:
Δ = +0.05 R per call** (a gate that improves a day trade by less than 1/20 of its risk is not worth a data pipeline).
Verdict mapping, per cell: **VALIDATED** = the gate above; **NULL** = the 95% CI's upper bound is below +0.05 R (the
useful effect is ruled out, including any wrong-sign result); **UNDERPOWERED** = neither (the CI still spans 0 and the
bar). Gold alone and indices alone are expected UNDERPOWERED (one / three markets).

## 6. Multiplicity — how many cells, and the corrected bar (required)

- **Scored cell:** one — H1 pooled Δ (net R). The gate is conjunctive (CI, halves, placebo, hit sign), no further
  correction.
- **Disaggregation** (FX / gold / indices for H1, H1b's three other contrasts, S2's 3 flags × 2 metrics, S3's per-group
  cells): Benjamini–Hochberg at q = 0.10 with `pFromCI` p-values; a survivor is a candidate only.
- S1 (A vs B H2H) is descriptive: it answers "does the DBP as a whole do better with or without V1", which H1 decides.
- **Promotion bar:** nothing here sizes a live position; the decision is to keep or retire a gate.

## 7. What this does NOT test (required)

- V1 with data momentum and stance: neither can be rebuilt point in time (no history), so the engine renormalises
  without them, as live when those stores fail. Data momentum reaches the DBP's call only through the macro score
  (and the dollar-smile line, which no rule reads).
- V1 with the futures-priced policy path: history uses the 2y-yield proxy (the live fallback).
- The AI analyst (process-ai): no model is called; only the system call is replayed.
- The vol-line σ_day: replaced by realised 20-day σ for every arm.
- Whether the structure layer itself has skill: B vs B0 is reported, not judged.

## 8. What each verdict changes (required)

- **VALIDATED:** V1 stays as the DBP gate; the agree-rows' edge is quoted on the card.
- **NULL / UNDERPOWERED:** V1 adds nothing demonstrable to the DBP; the owner can retire V1 and run the DBP as
  structure + event gate (or replace the macro side), with the forward head to head continuing.
- **MIRROR (harmful):** V1 removes the better calls; retire it from the gate first.

## 9. Controls (evidence pack)

- `scripts/evidence_pack/pack.py` on B's called rows (signal = V1 relation, outcome = net R): plant (Δ planted at 0.5×,
  1×, 2× the 0.05 R bar on agree rows must be found), block placebo, halves, by market and year; lookahead canary (the
  relation replaced by the d21 outcome sign must jump).
- Replay parity: the structure layer rebuilt from the fetched OANDA history at the stored production issue times
  (2026-11-17 →) must match the stored cards' W1 / D1 / H4 / break / side; the stored production engine record fed
  through the replay must reproduce the stored system call.
- Forward record (descriptive): from the stored process issues (`GET /api/desk-bias-process?dump=1`, read-only), the
  number of system calls and the number of structure sides V1 vetoed (no macro side or a conflict).

## Amendments

### A1 — 2026-12-06 — POST-HOC (results seen; describes only)
Recorded after the run, describing input choices made before any outcome was computed: (1) GBP's 2y policy proxy uses
the live source (BoE GLC nominal spot 2y) with history from the BoE archive workbooks (`scripts/dbp-without-v1/fetch_gbp2y.mjs`),
because the live fetcher keeps only 2025 onward; the banked V1 backtest had used the 5y. (2) The 2025-04-08 → 2026-07-02
calendar source holds US / Euro Area / UK releases only. (3) V1 has no macro side on NZDUSD in history (no NZD policy
series) and on 92% of USDCHF days. None of these changes a rule, a threshold or the gate; all apply to every arm.

## RESULTS

NULL — see `analysis/output/dbp-without-v1/RESULTS.md`. Pooled net R agree − disagree −0.012 [−0.047, +0.026]; gate 2 of 5.

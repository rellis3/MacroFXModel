# ema9-vwap-cross-3m-oot — does the same 3-minute EMA9 × session-VWAP cross pay on ten years of index M1, with a real volume VWAP?

**Pre-registered 2026-12-16, before any outcome on the scored window was computed.**

| | |
|---|---|
| ID / ledger id | `ema9-vwap-cross-3m-oot` (one scored question) |
| Branch | `claude/exciting-ritchie-rgofvf` |
| Register row | `plans/RESEARCH_REGISTER.md` → `ema9-vwap-cross-3m-oot` |
| Data | The ten-year index M1 store on the laptop clone, `portfolioBacktest/cache/<pair>_m1.parquet` (forge `INDEX_DATA_ROOT`, `INDEX_PAIRS`), read through `forge.bars.load_m1`: `nq`, `spx500`, `us30`, `us2000` → the NQ, SPX500, DOW, RUT of the first run. 3-minute RTH bars. **Scored window: the store's first session → 2026-07-25**, one session before the first run's window opened (2026-07-27), so every scored session is out of time for this rule, and all of it is before the 2026-08-21 lockbox cut. |
| Seed | `20261216` (same study family, same seed) |
| Uncertainty | date-clustered bootstrap, cluster = RTH session date across every instrument, B = 2,000, percentile CI |
| Scripts / outputs | `scripts/ema9-vwap-cross-3m/run_oot.py` (rule from `engine.py` / `core.py`, scoring from `study.py`) → `analysis/output/ema9-vwap-cross-3m-oot/` |
| Harness | own script, the same one the first run used, with the data root and the VWAP weighting as arguments |

## 1. The claim

The same claim as `ema9-vwap-cross-3m` (the YouTube/Vela clip, "$255,000 in the month of October"), asked of a decade
instead of 95 sessions, and with the one input the first run had to fake:

> EMA length nine, source close. VWAP anchor period session, source OH four. EMA nine crosses below the VWAP, buy
> puts; crosses above, buy calls. If candle breaches the EMA nine on the three minute time frame, exit your position.

**What is different from the banked run, and why this is not a re-cut of it:**

1. **A real volume-weighted VWAP.** The first run had no volume column in the cloud cache and used an equal-weighted
   cumulative OHLC4 (a session TWAP). US index volume is U-shaped, so the true VWAP sits lower in the first and last
   hour than the TWAP did, and the cross times move. The clip's VWAP is the real one; this run uses it.
2. **Out-of-time data**: the store's first session to 2026-07-25, none of which the first run read.
3. **Power**: roughly 25× the trades, which is what turns "we cannot exclude half a basis point" into a verdict.

The owner asked for this run directly (2026-12-16, "run it on the ten years with real volume").

## 2. Why it is not already settled

- `ema9-vwap-cross-3m` (**underpowered**, 2026-12-16, same family): gate 0/6, pooled −0.853 bp/trade [−2.148,
  +0.581], gross −0.176, on 95 sessions with a TWAP VWAP. It ruled out every edge at or above +0.581 bp/trade and
  nothing smaller, and it could not use volume. This study is the same rule on data it has not seen, with the input it
  lacked and the n to reach a null. Registered as a follow-up slug, not a re-run of the same cells.
- The §2 list of the first prereg still holds for the VWAP-fade and EMA-regime entries (`vwap-stretch-line-touch`,
  `fqt-vwap-fade`, `futures-exhaustion-vwap`, `vwap-extension-fade`, `ema-regime-line-filter`): none is an EMA × VWAP
  crossover entry.
- `beat-the-market-spy` (**validated**) remains the nearest positive prior for intraday VWAP momentum on indices, and
  remains a different rule (noise-band entry, VWAP as a stop).

## 3. Definitions, fixed in advance

Identical to `forge/EMA9_VWAP_CROSS_3M_PREREG.md` §3 — same bars (3-minute, 09:30–16:00 America/New_York, complete
sessions only, a bar's high/low the max/min of its three M1 highs/lows), same EMA9 (session-reset), same cross, same
close-through-EMA9 exit, same honest next-bar-open fill, same 0.68 bp round-trip cost, same six controls (C1 mirror,
C2 random side, C3 shifted anchor, C4 within-session shuffled bars, C5 always-long, C6 perfect foresight), same
date-clustered bootstrap — with these changes, all of them registered here before the run:

- **VWAP weighting.** Base arm = **volume** (`--vwap volume`), the 3-minute bar's summed M1 volume. The script
  **refuses to run** the base cell if any instrument's volume column is missing or has gaps; `--allow-no-volume`
  downgrades the run to a TWAP smoke test and stamps `smoke_test: true` in `results.json`.
- **Instruments.** Whichever of NQ, SPX500, DOW, RUT the store holds with usable volume, pooled and reported
  separately. The run prints its coverage table (rows, first and last session, share of bars with volume > 0) before
  any scoring, and that table goes in the results file. If fewer than two instruments survive, the run is reported as
  a coverage failure, not as a verdict.
- **Window.** Store start → **2026-07-25**. The 2026-07-27 → 2026-12-09 strip already scored by the first run is
  **not** re-scored here.
- **Stability gate.** Chronological halves **and** a per-year table; a majority of years positive is added to the gate
  (gate 7) because ten years can carry that test and 95 sessions could not.
- **Cost.** Base 0.68 bp round trip. Reported also at ×1.5 (V5), ×3 (V8, because OANDA spreads in the early years ran
  1.5–3.7× the December-2026 figure, per `market-stats-pd-break-oot`) and at zero (V6), plus the breakeven cost.

## 4. Hypotheses, expectation first

| # | Question | Pre-registered expectation |
|---|---|---|
| a | Pooled net bp per trade, volume VWAP, honest fill, cost ×1 | **No stated expectation.** The banked run excluded everything at or above +0.58 bp/trade on 95 sessions; it did not exclude a smaller edge, and it did not use volume. Recorded as "unknown, decided by the test". |
| b | Does the real VWAP change the answer? | Reported as V2 (TWAP) beside the base. A difference larger than the base cell's own CI width would say the first run's VWAP proxy mattered; stated either way. |
| c | **THE GATE** (all must hold for `VALIDATED`) | (1) pooled net CI entirely above 0; (2) above the C4 shuffled-bar p95; (3) above the C3 shifted-anchor p95; (4) both halves positive; (5) ≥ 3 of 4 instruments positive (or all but one, if fewer are present); (6) positive at 1.5× cost; (7) a majority of calendar years positive. Conjunctive gate → no Holm correction. |
| d | **THE MIRROR** (C1) | Gross mirror = −gross real to bootstrap error, as in the first run. Anything else voids the run until fixed. |
| e | Options overlay | Still not tested; the underlying stays the generous upper bound. |

## 5. Power — what this design can and cannot find

The control SD is the unsigned move of the rule's own entries (a control sample: it carries no side, so no outcome),
measured at run time and printed. From the first run, SD ≈ 15.3 bp per trade and ≈ 2.8 trades per session per
instrument.

| Cell | Planned n | Outcome SD (control) | Design effect | **MDE** (80% power, α 0.05) | Pass bar | Verdict |
|---|---|---|---|---|---|---|
| Pooled, volume VWAP | ≈ 28,000 trades (≈ 2,500 sessions × 4 instruments × 2.8) | ≈ 15.3 bp | 0.35 (4 correlated indices a date) | **≈ 0.39 bp / trade** | net > 0, CI above 0 | POWERED if n ≥ 10,000 |

- **MDE** = `2.8 × SD / √(n × 0.35)`, recomputed from the realised n and SD by the script and written to
  `results.json` under `power`. **If the realised MDE exceeds the 0.68 bp round-trip cost, the cell is UNDERPOWERED
  by design** and is reported that way; at n ≥ 10,000 the MDE is ≤ 0.65 bp, below the cost, which is the bar that
  matters: an edge the design cannot see is an edge too small to pay the spread.
- **NULL is reachable here and was not in the first run.** With a CI roughly ±0.5 bp instead of ±1.4, a pooled mean at
  or below zero gives a CI top below the pass bar, which is `NULL` by the protocol's rule.
- **UNDERPOWERED** if the CI still contains the pass bar.
- Per-instrument and per-year cells are disaggregation (BH q = 0.10 with the chance baseline), never a pass on their own.

## 6. Multiplicity — how many cells, and the corrected bar

- **Scored cells: one** — pooled net bp per trade, volume VWAP, honest fill, cost ×1, window to 2026-07-25.
  Conjunctive gate, no further correction.
- **Pre-listed variants** (descriptive): V1 optimistic fill, V2 TWAP VWAP, V3 wick exit, V4 continuous EMA,
  V5 cost ×1.5, V6 zero cost, V7 range-weighted VWAP, V8 cost ×3. Eight variants + the base; best-of-9 on noise is
  ≈ 1.1 SE, which is why only the base is scored.
- **Disaggregation**: 4 instruments × 2 halves + one row per calendar year, at BH q = 0.10 with the chance baseline.
  A survivor is a candidate for its own prereg, never a result.
- **No parameter sweep.** Same as the first prereg: no ATR stop, R-target, chop filter or daily loss limit. The EMA
  length stays 9, the anchor stays the session, the time frame stays 3 minutes.
- Promotion to anything live would still need |t| ≥ 3.

## 7. What this does NOT test

- **The dollar claim**, options mechanics (premium spread, theta, strike choice), and the clip's swept version — all
  out of scope, exactly as in the first prereg.
- **SPY/QQQ themselves**: index CFDs, not the ETFs.
- **Execution in the early years.** OANDA CFD spreads were materially wider before about 2018; V8 (cost ×3) is the
  sensitivity, not a measurement. No bid/ask path is used, so the cost is a model, and the breakeven cost is reported
  so a reader can reprice it.
- **Tick volume ≠ traded volume.** A broker CFD feed's volume is a tick count. It is the volume a retail chart would
  have shown — which is the claim being tested — but it is not exchange volume, and the VWAP it produces is not the
  one a futures desk would compute.
- **Cause.** A pass would say the rule paid in those years, not why.

## 7b. QA exemptions

None. The scored window ends 2026-07-25, before the lockbox cut, and the run is out of time with respect to the
banked study, so neither MISALIGNED nor NOT_REPLICATED should fire. If the store turns out to start late enough that
the sample cannot reach n ≥ 10,000, the honest outcome is `UNDERPOWERED`, which needs no exemption.

## 8. What each verdict changes

- **Pass** → ledger entry `ema9-vwap-cross-3m-oot` (domain `misc`), the `plans/MISC_STUDIES.md` row updated, the
  banked `underpowered` entry for the 95-session run reopened as superseded, and the next step is a forward record on
  frozen rules — **not** a live trade on a ten-year in-sample pass.
- **Null** → the family closes: the desk line becomes "the 3-minute EMA9 × session-VWAP cross earns nothing on US
  indices over a decade, with the real volume VWAP and on data the rule has not seen", and the decomposition from the
  first run (the cross's direction call, the exit against fixed time exits, the cost drag, each against the shuffled
  null) is repeated on the long sample to see whether any part survives length.
- **Underpowered** → say which number was not excluded and stop; there is no more index M1 to add.

---

## RESULTS — run <YYYY-MM-DD>

*Written to `analysis/output/ema9-vwap-cross-3m-oot/RESULTS.md`. Nothing above this line changes after the run.*

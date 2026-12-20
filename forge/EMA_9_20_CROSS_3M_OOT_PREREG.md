# ema-9-20-cross-3m-oot — the same 9/20 EMA cross on ten years of index M1

**Pre-registered 2026-12-19, before any outcome was computed.**

| | |
|---|---|
| ID / ledger ids | `ema-9-20-cross-3m-oot` — two scored cells, `E1` and `E2`, Holm over the two |
| Branch | `claude/exciting-ritchie-rgofvf` |
| Register row | `plans/RESEARCH_REGISTER.md` → `ema-9-20-cross-3m-oot` |
| Data | `portfolioBacktest/cache/<pair>_m1.parquet` on the laptop clone (forge `INDEX_DATA_ROOT`), read through `forge.bars.load_m1`: `nq`, `spx500`, `us30`, `us2000`. 3-minute RTH bars. **Scored window: store start → 2026-07-25**, which is out of time for the 94-session run and before the lockbox cut (`ema9-vwap-cross-3m-oot` found 2016-01-04 → 2026-07-24, ≈ 2,620 sessions an instrument). |
| Seed | `20261219` |
| Uncertainty | date-clustered bootstrap, cluster = session date across instruments, B = 2,000 |
| Scripts / outputs | `python scripts/ema-9-20-cross-3m/run.py --source forge --end 2026-07-25 --by-year --out analysis/output/ema-9-20-cross-3m-oot` — the same script and code path as the 94-session run → `analysis/output/ema-9-20-cross-3m-oot/` |
| Harness | the family's shared runner, which already scored the ten-year EMA9 × VWAP cell |

## 1. The claim

The claim, definitions, exits, controls, gates and exclusions of `forge/EMA_9_20_CROSS_3M_PREREG.md`, asked of a
decade instead of 94 sessions. **No volume is involved** — an EMA × EMA cross needs none — so unlike the VWAP family
this run adds no new input, only length: ≈ 25× the trades, which is what turns "we cannot exclude 2.4 bp" into a
verdict.

## 2. Why it is not already settled

`ema-9-20-cross-3m` (the 94-session run, same push) can only exclude a large effect; its own §5 says so before the
run. `ema9-vwap-cross-3m-oot` is **null** on the same bars and the same decade, but for the EMA9 × **VWAP** cross —
a different slow line. §2 of the main prereg lists the rest of the neighbourhood.

## 3. Definitions, fixed in advance

As `forge/EMA_9_20_CROSS_3M_PREREG.md` §3, with:

- **Window** store start → 2026-07-25, so none of it overlaps the 94-session run or the lockbox holdout.
- **Stability gate** adds a per-year table and the gate "a majority of calendar years positive", which a decade can
  carry and four months cannot.
- **Cost** base 0.68 bp, reported also at ×1.5 and ×3 (OANDA spreads ran 1.5–3.7× the December-2026 figure before
  about 2018, per `market-stats-pd-break-oot`) and at zero, plus the breakeven cost.
- **Coverage first.** The runner prints rows, first and last session per instrument before any scoring, and that
  table goes in the results file. Fewer than two instruments with usable coverage is a coverage failure, not a verdict.

## 4. Hypotheses, expectation first

As §4 of the main prereg (no expectation stated for either cell), plus the per-year gate in `THE GATE`.

## 5. Power — what this design can and cannot find

| Cell | Planned n | Outcome SD (control) | Design effect | **MDE** (80% power) | Pass bar | Verdict |
|---|---|---|---|---|---|---|
| E1, pooled | ≈ 50,000 (≈ 2,500 sessions × 4 × 5.3 crosses) | ≈ 23 bp | 0.35 | **≈ 0.46 bp / trade** | net > 0, CI above 0 | POWERED if n ≥ 12,000 |
| E2, pooled | ≈ 50,000 | ≈ 15 bp | 0.35 | **≈ 0.30 bp / trade** | net > 0, CI above 0 | POWERED if n ≥ 12,000 |

`MDE = 2.8 × SD / √(n × 0.35)`, recomputed from the realised n and SD by the runner and written to `results.json`.
**If the realised MDE exceeds the 0.68 bp round-trip cost the cell is UNDERPOWERED by design**; at n ≥ 12,000 it is
under the cost, which is the bar that matters — an edge the design cannot see is an edge too small to pay the spread.
A `NULL` is reachable here (a CI top below zero) and was not reachable in the 94-session run.

## 6. Multiplicity

Two scored cells, Holm at α = 0.05. Variants and disaggregation as the main prereg, plus one row per calendar year at
BH q = 0.10. No length sweep: `C3` draws random EMA pairs as a control and nothing it finds may be promoted.

## 7. What this does NOT test

As §7 of the main prereg. Additionally: no bid/ask path, so the cost is a model in every year, and tick volume plays
no part in this rule at all.

## 7b. QA exemptions

None. The window ends before the lockbox cut and is out of time with respect to the 94-session run.

## 8. What each verdict changes

- **Pass** → ledger entry, the 94-session row superseded, and a forward record on frozen rules — not a live trade on a
  ten-year in-sample pass.
- **Null** → the EMA-crossover family closes the way the VWAP family did, and the decomposition is repeated on the
  long sample to see whether any part survives length.
- **Underpowered** → say which number was not excluded; there is no more index M1 to add.

## Amendments

**A1 — 2026-12-19, PRE-RESULTS (no outcome on this study's window computed).** Pre-flight for the laptop run, recorded
before it happens:

- **The code path was smoke-tested**, `--source forge --by-year`, against the already-scored 2026-08-22 → 2026-12-09
  strip (not this study's window, which ends 2026-07-25). It completes, and `8_majority_of_years_positive` is both
  computed and **enforced** — `results.json.gate.gates_enforced` lists all eight. That matters for this file: until
  fault F2 was fixed on 2026-12-19 (`forge/EMA_9_20_CROSS_3M_PREREG.md`, Amendment A1), `decide()` enforced gate keys
  `1_`–`6_` only, so this run would have computed gate 8, printed it beside the verdict and ignored it — exactly the
  owner's 2026-12-13 rule. The fix is in the script this run uses.
- **Expected runtime** ≈ 39 minutes at the registered 500 draws (measured: 0.115 ms per instrument-session per rule
  pass × 10,156 instrument-sessions × ~2,020 passes), plus the M1 load and 3-minute bar build for four stores of
  ~3.5M rows and the per-year bootstraps. At `--draws 100` it is ≈ 8 minutes, but 500 is what §6 registers; lowering
  it is an amendment, not a free choice. The script lowers its own priority (`psutil`), so the H.E.L.I.X. recorder
  keeps the CPU.
- **The command, verbatim:** `python scripts/ema-9-20-cross-3m/run.py --source forge --end 2026-07-25 --by-year --out
  analysis/output/ema-9-20-cross-3m-oot` (`--root` defaults to `portfolioBacktest/cache`).

Nothing in §§1–8 changes.

---

## RESULTS — run <YYYY-MM-DD>

*Written to `analysis/output/ema-9-20-cross-3m-oot/RESULTS.md`.*

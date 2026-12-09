# line-system-forward-record: Jordan's 8-line system scored on sessions after 2026-12-02 only

**Pre-registered 2026-12-09. No session after 2026-12-02 has been scored by any line-system study.**

| | |
|---|---|
| ID / ledger id | `line-system-forward-record` |
| Branch | `ccr-2e7ffad7-k3ixh5` (PR #1804) |
| Source | `plans/JORDAN_STEPS.md` steps B and F (owner go 2026-12-09: "Do all other analysis") |
| Window | London sessions 2026-12-03 → **2027-06-01** (one look, on or after 2027-06-02). No earlier peek at outcomes |
| Engine | `line-system-tick-3mkt` arm `base` via `scripts/line-system-portfolio-scan/run.py` (our lines) and `scripts/line-edge-gold-vs-eur/run.py` (Jordan's recipe lines), with `LS_EXT_TO` set to the last full session, widths extended by `extend_widths.py` (asserts that old rows don't move) |
| Seed | `20270602` |

## Arms (fixed now)

| Arm | What | Why |
|---|---|---|
| F1 | Gold, our lines, 2m window | The only market positive after costs in 2023–26 (+0.08R, CI crosses 0) |
| B1 | 6E, Jordan's recipe lines (3-day ATR × textbook constants), 1m window | `line-edge-gold-vs-eur`: +0.18R gross over our lines, UNDERPOWERED; still −0.16 net |
| P1 | The P_sel portfolio of `line-system-portfolio-scan` at its IS-picked windows (fixed by that study's rule, whatever it turns out to be) | The portfolio question, on new data |

## Test

- **Per arm:**
  - Mean net R per trade over the window, with a 21-session block bootstrap 90% CI.
  - 20 same-window shuffled-line copies.
- **CONFIRMED (forward):**
  - mean net R > 0;
  - mean > the shuffled-copy p95;
  - CI lower bound > −0.05R.

  With fewer than 150 trades the ceiling is UNDERPOWERED, whatever the gates say.
- **B1 also needs:** net > 0. Gross over our lines alone doesn't count, because the arm loses after costs.
- **Otherwise:** NULL for that arm.

**Guess (labelled as a guess):** F1 is about a coin flip. B1 is NULL, because cost is the binding problem on 6E.

## Rules

- Lines, stops, targets and costs exactly as in the 2023–26 studies. No re-tuning in the window.
- If the NT8 or Dukascopy data has gaps, report coverage. Don't fill or drop sessions selectively.

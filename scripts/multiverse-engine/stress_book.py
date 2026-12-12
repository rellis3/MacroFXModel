"""Use 2 of the Multiverse (plans/MULTIVERSE_ENGINE.md): how bad can a decade of a rule get?

    python scripts/multiverse-engine/stress_book.py path/to/daily_pnl.csv --years 10 --universes 10000

Input: a CSV with columns date (YYYY-MM-DD, London session) and pnl (in R or account %, one row per session the rule
was live, 0 on flat days). The rule's own history is resampled in date blocks (stationary bootstrap, mean 10 sessions,
the same draw as the universes), which keeps its streaks and its bad clusters together. This DESCRIBES the spread of
outcomes of the history it is given; it does not test whether the rule has an edge (that is the rule's own verdict in
the Evidence Book). A short or in-sample history gives a flattering spread: the output says how many sessions it saw.

Output (analysis/output/multiverse-engine/stress_<name>.json): quantiles of max drawdown, worst year, final total,
P(losing year), longest recovery in sessions.
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parent))
import common as C  # noqa: E402
from multiverse import draw_dates  # noqa: E402

YEAR = 252


def stats_of(path: np.ndarray) -> dict:
    eq = np.cumsum(path)
    peak = np.maximum.accumulate(np.concatenate([[0.0], eq]))[1:]
    dd = peak - eq
    under = dd > 0
    longest = cur = 0
    for u in under:
        cur = cur + 1 if u else 0
        longest = max(longest, cur)
    years = path[: len(path) // YEAR * YEAR].reshape(-1, YEAR).sum(1) if len(path) >= YEAR else np.array([path.sum()])
    return dict(max_dd=float(dd.max()), final=float(eq[-1]), worst_year=float(years.min()),
                losing_years=float((years < 0).mean()), longest_under=int(longest))


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("csv")
    ap.add_argument("--years", type=float, default=10)
    ap.add_argument("--universes", type=int, default=10000)
    ap.add_argument("--name")
    a = ap.parse_args()
    df = pd.read_csv(a.csv).sort_values("date")
    pnl = df["pnl"].astype(float).values
    rng = np.random.default_rng(C.SEED)
    L = int(a.years * YEAR)
    res = [stats_of(pnl[draw_dates(len(pnl), L, rng)]) for _ in range(a.universes)]
    q = lambda k: {p: float(np.quantile([r[k] for r in res], p)) for p in (0.05, 0.25, 0.5, 0.75, 0.95)}
    out = dict(source=a.csv, sessions_seen=int(len(pnl)), years_simulated=a.years, universes=a.universes, seed=C.SEED,
               max_dd=q("max_dd"), worst_year=q("worst_year"), final=q("final"), longest_under=q("longest_under"),
               p_losing_year=float(np.mean([r["losing_years"] for r in res])),
               note="Describes the resampled spread of the given history; not an edge test.")
    name = a.name or Path(a.csv).stem
    C.OUT.mkdir(parents=True, exist_ok=True)
    (C.OUT / f"stress_{name}.json").write_text(json.dumps(out, indent=1))
    print(json.dumps({k: out[k] for k in ("sessions_seen", "max_dd", "worst_year", "p_losing_year")}, indent=1))


if __name__ == "__main__":
    main()

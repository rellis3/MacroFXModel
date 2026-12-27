"""Known-answer test of score.py: synthetic M1 caches run through the real loader and the real 30-minute measure. No market data is used.

    python scripts/release-book-forward/test_score.py

Planted book directions must read VALIDATED, planted opposite directions must be killed, and pure noise must not pass.
Also: each cell's result is recomputed by a plain loop, the clock and duplicate rules are checked, and a missing or stale cache is refused.
"""
import sys
import tempfile
from pathlib import Path

import numpy as np
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parent))
import score as S  # noqa: E402

cells = S.stated_cells()
p, _ = S.load_prints()
idx = pd.date_range(pd.Timestamp("2025-04-01", tz="UTC"), p["t0"].max() + pd.Timedelta(days=1), freq="min").as_unit("ns")
idx = idx[idx.dayofweek < 5]
base = idx.asi8 // 60_000_000_000


def caches(folder, plant, seed):
    """plant: +1 the book's direction, -1 its opposite, 0 noise. The jump lands in the release minute itself."""
    rng = np.random.default_rng(seed)
    S.M.M1_ROOT = Path(folder)
    for inst, g in S.make_rows(p, cells).groupby("instrument"):
        r = rng.normal(0, 1e-5, len(idx))
        if plant:
            for t, sgn in g.assign(j=g["sign"] * g["s"]).groupby("t0")["j"].sum().items():
                r[np.searchsorted(base, t.value // 60_000_000_000)] += plant * np.sign(sgn) * 3e-3
        pd.DataFrame({"close": 100 * np.exp(np.cumsum(r))}, index=idx.as_unit("us" if inst == "NQ" else "ns")).to_parquet(S.M.inst_file(inst))


def refused(f):
    try:
        f()
    except SystemExit as e:
        return str(e).startswith("REFUSED")
    return False


with tempfile.TemporaryDirectory() as d:
    caches(d, 1, 1)
    r = S.score(p, cells)
    assert r["verdict"] == "VALIDATED" and r["gate"]["share"]["value"] > 0.95, r["gate"]
    # independent recount of every cell, straight from the files
    got = {c["name"]: c for c in r["cells"]}
    n, cache = 0, {}
    for c in cells[cells["key"].isin(p["key"])].itertuples():
        if c.instrument not in cache:
            cache[c.instrument] = pd.read_parquet(S.M.inst_file(c.instrument))["close"]
        px = cache[c.instrument]
        up = {1: [], -1: []}
        for q in p[p["key"] == c.key].itertuples():
            a, b = px.loc[:q.t0 - pd.Timedelta(minutes=1)].iloc[-1], px.loc[:q.t0 + pd.Timedelta(minutes=29)].iloc[-1]
            if a != b:
                up[q.sign].append(b > a)
        name = f"{c.key}|{c.instrument}"
        if min(len(up[1]), len(up[-1])) < 3:
            assert name not in got
            continue
        assert abs((np.mean(up[1]) - np.mean(up[-1])) - got[name]["est"]) < 6e-4, name
        n += 1
    assert n == r["counts"]["eligible_cells"]
    print(f"planted: {r['verdict']}, {r['counts']['held']}/{n} cells held; every cell matches the plain recount")

    gone = S.M.inst_file("GOLD")
    keep = pd.read_parquet(gone)
    keep[keep.index < "2026-06-01"].to_parquet(gone)
    assert refused(lambda: S.score(p, cells)), "stale cache accepted"
    gone.unlink()
    assert refused(lambda: S.score(p, cells)), "missing cache accepted"
    print("stale and missing caches refused")

    caches(d, -1, 2)
    r = S.score(p, cells)
    assert r["verdict"] in ("NULL", "UNDERPOWERED") and r["gate"]["share"]["value"] < 0.05
    print("opposite:", r["verdict"], r["gate"]["share"]["value"])

    seen = []
    for k in range(5):
        caches(d, 0, 10 + k)
        r = S.score(p, cells)
        seen.append((r["verdict"], r["gate"]["share"]["value"]))
    assert all(v != "VALIDATED" for v, _ in seen), seen
    print("noise:", seen)

T = lambda s: pd.Timestamp(s, tz="UTC")
clk = {"US|x": 510}
c, log = S.clean(pd.DataFrame([("US|x", T("2026-01-05 14:30"), 1), ("US|x", T("2026-02-05 13:30"), 1), ("US|x", T("2026-03-05 13:30"), -1), ("US|x", T("2026-03-05 14:30"), 1),
                               ("US|x", T("2026-04-06 03:00"), 1), ("US|x", T("2026-05-05 14:00"), -1)], columns=["key", "t0", "sign"]), clk)
# 14:30 UTC in winter is 09:30 New York (one hour late, moved); March: two copies that disagree, both dropped; April: hours off, dropped; May: 10:00 New York, kept
assert list(c["t0"]) == [T("2026-01-05 13:30"), T("2026-02-05 13:30"), T("2026-05-05 14:00")], c
assert (log["one_hour_fault_moved"], log["more_than_2h_off_dropped"], log["disagreeing_groups_dropped"]) == (2, 1, 1), log
assert S.verdict(.75, .2, .001, .001, 1) == "VALIDATED" and S.verdict(.75, .2, .001, .02, 1) == "CONTEXT" and S.verdict(.65, .2, .001, .001, 1) == "CONTEXT"
assert S.verdict(.5, .2, .5, .5, .9) == "NULL" and S.verdict(.8, .04, .001, .001, .5) == "UNDERPOWERED"
print("clock, duplicate and verdict rules ok")

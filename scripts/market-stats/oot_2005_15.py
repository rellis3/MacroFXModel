"""market-stats-pd-break-oot (prereg forge/MARKET_STATS_PD_BREAK_OOT_PREREG.md).

The four index prior-day break cells kept by market-stats-prior-break, scored on 2005-2015 OANDA M1, years no
earlier study read. Uses prior_break.py / playbook.py / run.py unchanged: only the data paths (the long fetch in
VolRangeForecaster/data/m1_long/) and the date window differ.

  python scripts/market-stats/oot_2005_15.py                       # the pre-registered window 2005-01-03 .. 2015-12-31
  python scripts/market-stats/oot_2005_15.py --window 2016-01-04 2026-12-11 --tag repro   # bug-audit 3: match the parent
"""
import json
import os
import sys
import time
from multiprocessing import Pool

sys.path.insert(0, os.path.dirname(__file__))
import numpy as np                    # noqa: E402
import pandas as pd                   # noqa: E402
import playbook as pb                 # noqa: E402
import run as base                    # noqa: E402
import prior_break as PB              # noqa: E402

SEED = 20261213
LONG = os.path.join(base.REPO, "VolRangeForecaster", "data", "m1_long")
OUT = os.path.join(base.REPO, "analysis", "output", "market-stats-pd-break-oot")
MARKETS = ["NQ", "DE30", "US2000"]
PRIMARY = [("NQ", "U", "RTH_PD|BREAK_t1_s0.5"), ("NQ", "U", "RTH_PD|BREAK_t1_s1"),
           ("DE30", "L", "CASH_PD|BREAK_t0.5_s0.25"), ("DE30", "L", "CASH_PD|BREAK_t0.5_s0.5")]
SECONDARY = [("US2000", "U", "RTH_PD|BREAK_t0.5_s0.25"), ("US2000", "U", "RTH_PD|BREAK_t0.5_s0.5"),
             ("DE30", "L", "PD|BREAK_t0.5_s0.5")]
WINDOW = ["2005-01-03", "2015-12-31"]
if "--window" in sys.argv:
    k = sys.argv.index("--window")
    WINDOW = sys.argv[k + 1:k + 3]
TAG = sys.argv[sys.argv.index("--tag") + 1] if "--tag" in sys.argv else "oot"
os.environ["MS_OOT_FROM"], os.environ["MS_OOT_TO"] = WINDOW   # workers read these

# --- the only changes to the parent's code: data paths, loader (column `time`, date window), seed, markets, cells
for k in MARKETS:
    p, a, c = base.INSTR[k]
    base.INSTR[k] = (os.path.join(LONG, k.lower() + "_m1.parquet"), a, c)
_load = base.load_m1


def load_long(path):
    df = pd.read_parquet(path)
    if "time" in df.columns:
        df = df.set_index("time")
    df.index = pd.DatetimeIndex(df.index)
    if df.index.tz is None:
        df.index = df.index.tz_localize("UTC")
    df = df[~df.index.duplicated(keep="first")].sort_index()
    lo = pd.Timestamp(os.environ["MS_OOT_FROM"], tz="Europe/London") - pd.Timedelta(days=4)   # one prior session + slack
    hi = pd.Timestamp(os.environ["MS_OOT_TO"], tz="Europe/London") + pd.Timedelta(days=1)
    return df.loc[lo:hi, ["open", "high", "low", "close"]].astype(float)


base.load_m1 = load_long
PB.SEED = SEED
PB.MARKETS = MARKETS
PB.CANDS = PRIMARY + SECONDARY
PB.OUT = OUT


def run_one(inst):
    """prior_break.run_one, then drop sessions outside the window (the loader keeps a few days of slack)."""
    rows = PB.run_one(inst)
    lo, hi = pd.Timestamp(WINDOW[0]), pd.Timestamp(WINDOW[1])
    return [r for r in rows if lo <= pd.Timestamp(r[3]) <= hi]


def audit(inst):
    """Bug-audit 1, 2 and the in-file spread: sessions and bars per session by year, bid/ask spread at entry hours."""
    path, _, cls = base.INSTR[inst]
    df = pd.read_parquet(path)
    df = df.set_index(pd.DatetimeIndex(df["time"]).tz_localize("UTC")).sort_index()
    lo = pd.Timestamp(WINDOW[0], tz="UTC"); hi = pd.Timestamp(WINDOW[1], tz="UTC") + pd.Timedelta(days=1)
    df = df.loc[lo:hi]
    tz = "America/New_York" if cls == "USIDX" else "Europe/London"
    loc = df.index.tz_convert(tz)
    h = loc.hour + loc.minute / 60
    sess = (h >= 9.5) & (h < 16) if cls == "USIDX" else (h >= 8) & (h < 16.5)
    s = df[sess]
    yr = s.index.tz_convert(tz).year
    day = s.index.tz_convert(tz).date
    per = pd.Series(1, index=[yr, day]).groupby(level=[0, 1]).sum()
    out = {}
    for y, g in per.groupby(level=0):
        out[int(y)] = {"sessions": int(len(g)), "bars_per_session_median": float(g.median())}
    if "bid_c" in s.columns:
        sp = (s["ask_c"] - s["bid_c"]) / s["close"] * 100
        for y, g in sp.groupby(yr):
            out[int(y)]["spread_pct_median"] = round(float(g.median()), 5)
    return inst, out


def pooled(df, keys, rng, col="net"):
    g = df[df["key"].isin(keys) & (df["var"] == "real")]
    if len(g) < 30:
        return {"n": int(len(g))}
    x = g[col].to_numpy(); m = g["month"].to_numpy()
    return {"n": int(len(g)), "net": PB.r4(x.mean()), "ci_month": PB.cluster_mean_ci(x, m, rng)}


if __name__ == "__main__":
    t0 = time.time()
    os.makedirs(OUT, exist_ok=True)
    cache = os.path.join(OUT, f"_rows_{TAG}.parquet")
    if "--summarise-only" in sys.argv and os.path.exists(cache):
        rows = list(pd.read_parquet(cache).itertuples(index=False, name=None))
        audits = json.load(open(os.path.join(OUT, f"audit_{TAG}.json")))
    else:
        with Pool(int(os.environ.get("MS_WORKERS", "3"))) as pool:
            audits = dict(pool.map(audit, MARKETS))
            parts = pool.map(run_one, MARKETS)
        rows = [r for p in parts for r in p]
        pd.DataFrame(rows, columns=["inst", "frame", "cell", "date", "i", "nd", "var", "net", "net15", "nnet",
                                    "nnet15"]).to_parquet(cache)
        json.dump(audits, open(os.path.join(OUT, f"audit_{TAG}.json"), "w"), indent=1)
    res = PB.summarise(rows, None)          # per-cell rows, H2/H3/H4 flags, family, control (parent's code)
    df = pd.DataFrame(rows, columns=["inst", "frame", "cell", "date", "i", "nd", "var", "net", "net15", "nnet", "nnet15"])
    df["date"] = pd.to_datetime(df["date"])
    df["month"] = (df["date"].dt.year * 12 + df["date"].dt.month).astype(int)
    df["key"] = df["inst"] + "|" + df["frame"] + "|" + df["cell"]
    rng = np.random.default_rng([SEED, 7, 2])
    pk = {f"{a}|{b}|{c}" for a, b, c in PRIMARY}
    sk = {f"{a}|{b}|{c}" for a, b, c in SECONDARY}
    oot = {"window": WINDOW, "tag": TAG, "seed": SEED, "prereg": "forge/MARKET_STATS_PD_BREAK_OOT_PREREG.md",
           "primary": {"pooled": pooled(df, pk, rng), "pooled_cost15": pooled(df, pk, rng, "net15"),
                       "by_market": {m: pooled(df, {k for k in pk if k.startswith(m + "|")}, rng) for m in ("NQ", "DE30")},
                       "by_market_cost15": {m: pooled(df, {k for k in pk if k.startswith(m + "|")}, rng, "net15")
                                            for m in ("NQ", "DE30")},
                       "by_year": {}, "null_pooled": None, "next_bar_pooled": None,
                       "real_minus_fake_by_market": {}},
           "secondary": {"pooled": pooled(df, sk, rng), "pooled_cost15": pooled(df, sk, rng, "net15")},
           "cells": {k: res["cells"].get(k) for k in sorted(pk | sk)}, "audit": audits}
    g = df[df["key"].isin(pk)]
    gr = g[g["var"] == "real"]
    for y, gy in gr.groupby(gr["date"].dt.year):
        oot["primary"]["by_year"][int(y)] = {"n": int(len(gy)), "net": PB.r4(gy["net"].mean())}
    gn = g[g["var"] == "null"]
    oot["primary"]["null_pooled"] = {"n": int(len(gn)), "net": PB.r4(gn["net"].mean()),
                                     "ci_month": PB.cluster_mean_ci(gn["net"].to_numpy(), gn["month"].to_numpy(), rng)}
    nn = gr["nnet"].dropna()
    oot["primary"]["next_bar_pooled"] = {"n": int(len(nn)), "net": PB.r4(nn.mean()) if len(nn) else None}
    for m in ("NQ", "DE30"):
        r = gr[gr["inst"] == m]; f = g[(g["inst"] == m) & g["var"].str.startswith("plac")]
        oot["primary"]["real_minus_fake_by_market"][m] = {
            "diff": PB.r4(r["net"].mean() - f["net"].mean()) if len(f) else None,
            "ci_diff_month": PB.cluster_diff_ci(r["net"].to_numpy(), r["month"].to_numpy(), f["net"].to_numpy(),
                                                f["month"].to_numpy(), rng)}
    # verdict (prereg section 7)
    p = oot["primary"]["pooled"]; ci = p.get("ci_month")
    mk = oot["primary"]["by_market"]
    if p["n"] < 2000 or not ci:
        v = "UNDERPOWERED"
    elif ci[0] > 0 and all((mk[m].get("net") or 0) > 0 for m in ("NQ", "DE30")):
        v = "VALIDATED"
    elif ci[1] < 0.01:
        v = "NULL"
    else:
        v = "UNDERPOWERED"
    oot["verdict"] = v if TAG == "oot" else None
    json.dump(oot, open(os.path.join(OUT, f"results_{TAG}.json"), "w"), indent=1)
    print(json.dumps({k: oot[k] for k in ("window", "verdict", "primary", "secondary")}, indent=1))
    print(json.dumps(oot["audit"], indent=1))
    print(f"done in {time.time() - t0:.0f}s")

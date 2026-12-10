"""C4 replay data: out-of-sample odds at every line touch and gap jump, per day, for the replay page.
Owner go 2026-12-01. Tool (presentation of C3/C3b output), not a new test.

Odds come from the same walk-forward (each 6-month block fitted on the 3 years before it). All blocks are written,
2020-10 to the end of the data (2026-08-20; owner 2026-12-02: this is analysis, show everything). Lockbox untouched. Models use C.OG's layers only (vol distribution
+ speed) on top of base (forecast + hour + side) and, for touches, the touch layer (number, time since, pullback).
  touches (k = 0.1): which way over 4 h (breakout / reversion / neither), big move next 1 h (vol expansion)
  gap jumps (30m-1d >= 0.8): which way over 4 h, big move next 1 h
"Normal" = the base model's odds (forecast + time only), so the page shows what the vol state changed.
Per instrument-year file: 5-min bars (00:00-22:00) as integer offsets from the open in 0.1 bp, the lines, the vol
strip (percentiles per timeframe every 30 min), and the events.

  python scripts/vol-term-structure/c4_replay.py [INSTR ...]
"""
import os
for _v in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS"):
    os.environ.setdefault(_v, "1")
import json
import sys
import time

import numpy as np
import pandas as pd

import c1_calibration as C1
import c3_sweep as C3
import c3b_touches as C3B
from common import HR_LO, NMIN, ROOT

OUT = ROOT / "analysis" / "output" / "vol-term-structure-surface" / ("replay_qlike" if C3.QLIKE else "replay")
SEAL = C1.LAST + pd.Timedelta(days=1)          # end of data: nothing held back (owner 2026-12-02)
STRIP = ["5m", "30m", "2h", "1d", "1w", "2w", "4w"]
LINEKEYS = [f"{s}_{p}" for s in C3.LKEYS for p in ("p50", "p75", "p90")]


def oos(D, ycol, K, layers):
    """walk-forward probabilities for review blocks; returns DataFrame index -> P_full, P_base."""
    allc = [c for _, cs in layers for c in cs]
    D = D[D[ycol] >= 0].dropna(subset=allc)
    nb = len(layers[0][1])
    full = [c for _, cs in layers for c in cs]
    base = layers[0][1]
    out = []
    for c0, t0, t1 in C1.blocks():
        if t0 >= SEAL:
            continue
        cal, te = D[(D.date >= c0) & (D.date < t0)], D[(D.date >= t0) & (D.date < t1) & (D.date < SEAL)]
        if len(te) == 0 or len(cal) < 200 or cal[ycol].nunique() < K:
            continue
        v0 = t0 - pd.DateOffset(months=6)
        tr, va = cal[cal.date < v0], cal[cal.date >= v0]
        res = {}
        for tag, cols in (("full", full), ("base", base)):
            best = 0.1 if C1.SMOKE else min(C1.CS, key=lambda C: C1.ll_rows(C1.fit_pred(
                tr[cols].to_numpy(), tr[ycol].to_numpy(), va[cols].to_numpy(), C, K, nb), va[ycol].to_numpy()).mean())
            res[tag] = C1.fit_pred(cal[cols].to_numpy(), cal[ycol].to_numpy(), te[cols].to_numpy(), best, K, nb)
        for i, ix in enumerate(te.index):
            out.append((ix, res["full"][i], res["base"][i]))
    return {ix: (pf, pb) for ix, pf, pb in out}


def prep(D, X, Fd):
    D = D.reset_index(drop=True)
    D["date"] = X["dates"][D["s"].to_numpy()]
    D["side_f"] = D["side"].astype(float)
    hr = (D["m"] // 60).clip(HR_LO, 19)          # common.HR_LO: 2 (hours 0-2 lumped) unless touches start before 02:00
    for h in range(HR_LO + 1, 20):
        D[f"hr_{h}"] = (hr == h).astype(float)
    D = C3.attach(X, D, Fd)
    num = D.select_dtypes("number").columns
    D[num] = D[num].replace([np.inf, -np.inf], np.nan)   # no bars before the moment (gold/NQ daily break): dropped like other gaps
    return D


def run(name):
    t0 = time.time()
    X = C1.features(name)
    fc = C3.forecast(name, X["dates"])
    Fd = {k: v for k, v in X["F"].items() if C1.FAM["dist"](k) or C1.FAM["speed"](k)}
    distk = [k for k in Fd if C1.FAM["dist"](k)]
    spdk = [k for k in Fd if C1.FAM["speed"](k)]
    base = ["lsig", "rng", "side_f"] + [f"hr_{h}" for h in range(3, 20)]
    # touches
    T = C3B.build(X, fc)
    T = prep(T[T.k == 0.1], X, Fd)
    T["since_f"] = T["log_since"]
    for t in (2, 3, 4):
        T[f"tn_{t}"] = (T["tn"] == t).astype(float)
    touch = ["tn_2", "tn_3", "tn_4", "since_f", "pull"]
    dist, spd = C3.side_terms(T, list(distk)), C3.side_terms(T, list(spdk))
    LT = [("base", base + ["is75"]), ("touch", touch), ("dist", dist), ("speed", spd)]
    T["is75"] = T["set"].str.endswith("75").astype(float)
    P = {}
    for st in C3.LINESETS:
        Ts = T[T.set == st]
        P[(st, "y")] = oos(Ts, "y240", 3, LT)
        P[(st, "e")] = oos(Ts, "e60", 2, LT)
        C1.log(f"  {name} {st}: {len(P[(st, 'y')])} touches with odds")
    # gap jumps 30m-1d @ 0.8
    G = C3.build(X, fc)
    G = prep(G[G.set == "gap30m-1d@0.8"], X, Fd)
    gd, gs = C3.side_terms(G, list(distk)), C3.side_terms(G, list(spdk))
    LG = [("base", base), ("dist", gd), ("speed", gs)]
    PG = {"y": oos(G, "y240", 3, LG), "e": oos(G, "e60", 2, LG)}
    C1.log(f"  {name} gap: {len(PG['y'])} jumps with odds  {time.time() - t0:.0f}s")
    # per-day payload, review period only
    S = len(X["dates"])
    hi, lo, cl = X["hi"], X["lo"], X["cl"]
    op = fc["open"].to_numpy()
    strip = {h: X["F"][f"L|{h}"].reshape(S, -1) for h in STRIP}
    gap = X["F"]["G|30m-1d"].reshape(S, -1)
    days = {}
    keep = np.where((X["dates"] >= C1.FIRST_TEST) & (X["dates"] < SEAL) & np.isfinite(op))[0]
    for s in keep:
        o = op[s]
        H = hi[s].reshape(-1, 5)
        Lw = lo[s].reshape(-1, 5)
        C = cl[s].reshape(-1, 5)
        with np.errstate(all="ignore"):
            h5, l5 = np.nanmax(H, 1), np.nanmin(Lw, 1)
            c5 = pd.DataFrame(C).ffill(axis=1).to_numpy()[:, -1]
        enc = lambda a: [None if not np.isfinite(x) else int(round((x / o - 1) * 1e5)) for x in a]
        marks = np.arange(5, NMIN // 5, 6)          # every 30 min (mark b covers up to minute 5b+4)
        days[str(X["dates"][s].date())] = {
            "open": float(o), "h": enc(h5), "l": enc(l5), "c": enc(c5),
            "lines": {k: (None if not np.isfinite(fc[f"pit_{k}"].iloc[s]) else round(float(fc[f"pit_{k}"].iloc[s]), 4)) for k in LINEKEYS},
            "strip": {"t": [int(5 * b + 5) for b in marks], **{h: [None if not np.isfinite(x) else round(float(x), 2) for x in strip[h][s, marks]] for h in STRIP},
                      "gap": [None if not np.isfinite(x) else round(float(x), 2) for x in gap[s, marks]]},
            "ev": []}
    names = ["breakout", "reversion", "neither"]
    for st in C3.LINESETS:
        Ts = T[T.set == st]
        for ix, r in Ts.iterrows():
            if ix not in P[(st, "y")]:
                continue
            d = str(r["date"].date())
            if d not in days:
                continue
            pf, pb = P[(st, "y")][ix]
            ef = P[(st, "e")].get(ix)
            days[d]["ev"].append({"kind": "touch", "line": st, "side": int(r["side"]), "t": int(r["m"]), "n": int(r["touch_n"]),
                                  "p": [round(float(x), 3) for x in pf], "p0": [round(float(x), 3) for x in pb],
                                  "big": None if ef is None else round(float(ef[0][1]), 3), "big0": None if ef is None else round(float(ef[1][1]), 3),
                                  "out": names[int(r["y240"])], "bigout": None if r["e60"] < 0 else int(r["e60"]),
                                  "vol": {h: (None if not np.isfinite(r[f"L|{h}"]) else round(float(r[f"L|{h}"]), 2)) for h in STRIP},
                                  "gap": None if not np.isfinite(r["G|30m-1d"]) else round(float(r["G|30m-1d"]), 2)})
    for ix, r in G.iterrows():
        if ix not in PG["y"]:
            continue
        d = str(r["date"].date())
        if d not in days:
            continue
        pf, pb = PG["y"][ix]
        ef = PG["e"].get(ix)
        days[d]["ev"].append({"kind": "gap", "line": "gap 30m-1d", "side": int(r["side"]), "t": int(r["m"]), "n": 1,
                              "p": [round(float(x), 3) for x in pf], "p0": [round(float(x), 3) for x in pb],
                              "big": None if ef is None else round(float(ef[0][1]), 3), "big0": None if ef is None else round(float(ef[1][1]), 3),
                              "out": names[int(r["y240"])], "bigout": None if r["e60"] < 0 else int(r["e60"]),
                              "vol": {h: (None if not np.isfinite(r[f"L|{h}"]) else round(float(r[f"L|{h}"]), 2)) for h in STRIP},
                              "gap": round(float(r["G|30m-1d"]), 2)})
    OUT.mkdir(parents=True, exist_ok=True)
    years = sorted({d[:4] for d in days})
    for y in years:
        sub = {d: v for d, v in days.items() if d.startswith(y)}
        for v in sub.values():
            v["ev"].sort(key=lambda e: e["t"])
            compact(v)
        (OUT / f"{name}_{y}.json").write_text(json.dumps({"instrument": name, "year": y, "days": sub}, separators=(",", ":")), encoding="utf-8")
    write_index()
    C1.log(f"  {name}: replay written {len(days)} days {time.time() - t0:.0f}s")


def compact(day):
    """smaller files: percentiles as 0-100 ints, odds as 0-1000 ints, event vol as a list in STRIP order."""
    pc = lambda x: None if x is None else int(round(x * 100))
    od = lambda x: None if x is None else int(round(x * 1000))
    st = day["strip"]
    for k in STRIP + ["gap"]:
        st[k] = [pc(x) for x in st[k]]
    for e in day["ev"]:
        e["p"], e["p0"] = [od(x) for x in e["p"]], [od(x) for x in e["p0"]]
        e["big"], e["big0"], e["gap"] = od(e["big"]), od(e["big0"]), pc(e["gap"])
        e["vol"] = [pc(e["vol"][h]) for h in STRIP]
    day["v"] = 2
    return day


def write_index():
    """rebuilt from the files on disk (parallel runs per instrument; the last to finish sees all)."""
    I = {}
    for f in sorted(OUT.glob("*_*.json")):
        n, y = f.stem.rsplit("_", 1)
        I.setdefault(n, {"years": []})["years"].append(y)
    for n, v in I.items():
        v["years"].sort()
        d0 = json.loads((OUT / f"{n}_{v['years'][0]}.json").read_text())["days"]
        d1 = json.loads((OUT / f"{n}_{v['years'][-1]}.json").read_text())["days"]
        v["first"], v["last"] = min(d0), max(d1)
    (OUT / "index.json").write_text(json.dumps(I, indent=1), encoding="utf-8")


if __name__ == "__main__":
    if sys.argv[1:] == ["--index"]:
        write_index()
        sys.exit()
    if sys.argv[1:] == ["--compact"]:                # convert files written before compact() existed
        for f in sorted(OUT.glob("*_*.json")):
            J = json.loads(f.read_text())
            for v in J["days"].values():
                if v.get("v") != 2:
                    compact(v)
            f.write_text(json.dumps(J, separators=(",", ":")), encoding="utf-8")
        sys.exit()
    names = sys.argv[1:] or ["EURUSD", "GBPUSD", "GOLD", "NQ"]
    C1.LOG = open(C1.DATA / f"c4_{'smoke_' if C1.SMOKE else ''}{'_'.join(names)}.log", "a", encoding="utf-8")
    C3B.LOG = C1.LOG
    C1.log(f"C4 replay start {pd.Timestamp.now()}  {names}")
    for n in names:
        run(n)

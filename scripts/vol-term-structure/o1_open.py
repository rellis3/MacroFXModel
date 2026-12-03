"""O1: the day's open as its own line. Brief: book section 26 (owner go 2026-12-03). Market finding, exploratory.

Touch: price trades back at the London-midnight open after having been at least k x forecast sigma away (k = 0.1, the
re-arm rule of C3b), 02:05-20:00 London. Touch number 1 = the first return after the open print. Side = the side it
came from (+1 from below, -1 from above).
Outcome from the minute after the touch, within 1 / 2 / 4 h (cut 22:00):
  crosses = on through to the Forecast p50 line on the far side first (O-H p50 if it came from below, O-L p50 if from
            above); rejects = back to the p50 line on the side it came from first; neither.
  Big move next 1 / 2 / 4 h (vol expansion, as C2/C3b).
Layers: base (forecast + hour + side) -> touch (number, time since, pullback) -> vol distribution -> speed. Same
walk-forward as C3b/C4 (3-year calibration, 6-month blocks, all 13 blocks to DATA_END), session bootstrap.

Implementation: the C3b touch engine with a pseudo line set whose touch line sits at the open (offset 0), whose
"next line out" is the far-side p50 and whose "line inside" is the near-side p50. So C3b's breakout = crosses and
reversion = rejects. Nothing in C3b/C4 outputs changes.

Writes tables/o1_open_<I>.json and replay_open/<I>_<Y>.json (per-day open events with odds, for the replay page).

    python scripts/vol-term-structure/o1_open.py [INSTR ...]
"""
import json
import sys
import time

import numpy as np
import pandas as pd

try:
    import psutil
    psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception:
    pass

import c1_calibration as C1
import c3_sweep as C3

# pseudo line set: zu used when price comes from below (side +1), zd from above (side -1)
C3.LINESETS = {"open": ("zu", "zd", "p50", "p75", "p90")}
C3.LKEYS = ["oh", "zd", "zu"]
C3._CD = "zd"
import c3b_touches as C3B  # noqa: E402
import c4_replay as C4  # noqa: E402
from common import ROOT, TABLES, save_json  # noqa: E402

OUT = ROOT / "analysis" / "output" / "vol-term-structure-surface" / "replay_open"
NAMES = ["crosses", "rejects", "neither"]


def forecast(name, dates):
    f = pd.read_csv(C1.IN_ROOT / "analysis" / "output" / "forecast_history" / f"{name}.csv",
                    usecols=["date", "open", "pit_sig_daily", "pit_hl_p50"] + [f"pit_{s}_{p}" for s in ("oh", "ol") for p in ("p50", "p75", "p90")])
    f["date"] = pd.to_datetime(f["date"])
    f = f.set_index("date").reindex(dates)
    oh, ol = f["pit_oh_p50"], f["pit_ol_p50"]
    f["pit_zu_p50"], f["pit_zu_p75"], f["pit_zu_p90"] = 0.0 * oh, oh, -ol     # line at open; out = +OH p50; inside = -OL p50
    f["pit_zd_p50"], f["pit_zd_p75"], f["pit_zd_p90"] = 0.0 * ol, ol, -oh     # line at open; out = -OL p50; inside = +OH p50
    return f


def run(name):
    t0 = time.time()
    X = C1.features(name)
    fc = forecast(name, X["dates"])
    D = C3B.build(X, fc)
    D = D[D.k == 0.1].copy()
    D["touch_n"] = (D["touch_n"] - 1).clip(lower=1)      # touch 1 of the engine is the open print itself
    D["tn"] = D["touch_n"].clip(upper=4)
    Fd = {k: v for k, v in X["F"].items() if C1.FAM["dist"](k) or C1.FAM["speed"](k)}
    distk = [k for k in Fd if C1.FAM["dist"](k)]
    spdk = [k for k in Fd if C1.FAM["speed"](k)]
    T = C4.prep(D, X, Fd)
    T["since_f"] = T["log_since"]
    for t in (2, 3, 4):
        T[f"tn_{t}"] = (T["tn"] == t).astype(float)
    base = ["lsig", "rng", "side_f"] + [f"hr_{h}" for h in range(3, 20)]
    touch = ["tn_2", "tn_3", "tn_4", "since_f", "pull"]
    dist, spd = C3.side_terms(T, list(distk)), C3.side_terms(T, list(spdk))
    LT = [("base", base), ("touch", touch), ("dist", dist), ("speed", spd)]
    allc = [c for _, cs in LT for c in cs]
    bad = ~np.isfinite(T[allc].to_numpy(float))
    inf_cols = {c: int(n) for c, n in zip(allc, np.isinf(T[allc].to_numpy(float)).sum(0)) if n}
    T[allc] = T[allc].replace([np.inf, -np.inf], np.nan)     # no bars before the touch (daily break): dropped like other gaps
    C1.log(f"  {name}: {len(T)} open touches built, infinite inputs set missing {inf_cols} {time.time() - t0:.0f}s")
    # lift tables (C3b walk), outcome shares
    res = {"instrument": name, "label": "O1 the open as a line; crosses = C3b breakout slot, rejects = reversion slot",
           "data_end": str(C1.LAST.date()), "n_touches": int(len(T)), "infinite_inputs_dropped": inf_cols, "walk": {}}
    for ycol, K in (("y60", 3), ("y120", 3), ("y240", 3), ("e60", 2), ("e120", 2), ("e240", 2)):
        blocks, rows, names = C3B.walk(T, ycol, K, LT, [])
        P = C3B.pooled(rows, names, False)
        res["walk"][ycol] = {"pooled": P, "blocks_positive": {n: f"{sum(b['lift_' + n] > 0 for b in blocks)}/{len(blocks)}" for n in names[1:]},
                             "blocks": blocks}
        C1.log(f"  {name} {ycol}: " + (" | ".join(f"{k} {v}" for k, v in P.items() if k.startswith(("lift", "adds"))) if P else "none"))
    d = T[(T.y240 >= 0) & (T.date >= C1.FIRST_TEST)].copy()
    d["tnl"] = d["tn"].map({1: "1st", 2: "2nd", 3: "3rd", 4: "4th+"})
    d["sess"] = pd.cut(d["m"], [s[1] for s in C3B.SESS] + [C3B.SESS[-1][2]], right=False, labels=[s[0] for s in C3B.SESS])
    sh = lambda g, W: {"n": len(g), "crosses": round(float((g[f"y{W}"] == 0).mean()), 4), "rejects": round(float((g[f"y{W}"] == 1).mean()), 4),
                       "neither": round(float((g[f"y{W}"] == 2).mean()), 4),
                       "big_move": round(float((g.loc[g[f"e{W}"] >= 0, f"e{W}"] == 1).mean()), 4) if (g[f"e{W}"] >= 0).any() else None}
    res["shares"] = {"all": {W: sh(d, W) for W in (60, 120, 240)},
                     "by_touch": {a: sh(g, 240) for a, g in d.groupby("tnl")},
                     "by_session": {str(a): sh(g, 240) for a, g in d.groupby("sess", observed=True)},
                     "by_side": {("from below" if a > 0 else "from above"): sh(g, 240) for a, g in d.groupby("side")}}
    save_json(res, TABLES / f"o1_open_{name}.json")
    # replay events: walk-forward odds per touch
    Py, Pe = C4.oos(T, "y240", 3, LT), C4.oos(T, "e60", 2, LT)
    od = lambda x: None if x is None else int(round(float(x) * 1000))
    days = {}
    for ix, r in T.iterrows():
        if ix not in Py:
            continue
        pf, pb = Py[ix]
        ef = Pe.get(ix)
        days.setdefault(str(r["date"].date()), []).append(
            {"kind": "open", "line": "open", "side": int(r["side"]), "t": int(r["m"]), "n": int(r["touch_n"]),
             "p": [od(x) for x in pf], "p0": [od(x) for x in pb],
             "big": None if ef is None else od(ef[0][1]), "big0": None if ef is None else od(ef[1][1]),
             "out": NAMES[int(r["y240"])] if r["y240"] >= 0 else None, "bigout": None if r["e60"] < 0 else int(r["e60"])})
    OUT.mkdir(parents=True, exist_ok=True)
    for y in sorted({k[:4] for k in days}):
        sub = {k: sorted(v, key=lambda e: e["t"]) for k, v in days.items() if k.startswith(y)}
        (OUT / f"{name}_{y}.json").write_text(json.dumps({"instrument": name, "year": y, "days": sub}, separators=(",", ":")), encoding="utf-8")
    C1.log(f"  {name}: O1 done, {sum(len(v) for v in days.values())} events with odds {time.time() - t0:.0f}s")


if __name__ == "__main__":
    names = sys.argv[1:] or ["EURUSD", "GBPUSD", "GOLD", "NQ"]
    C1.LOG = open(C1.DATA / f"o1_{'_'.join(names)}.log", "a", encoding="utf-8")
    C3B.LOG = C1.LOG
    C3.LOG = C1.LOG
    for n in names:
        run(n)

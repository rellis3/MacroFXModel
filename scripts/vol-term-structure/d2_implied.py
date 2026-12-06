"""D2d: curvature of implied vol, daily (C.OG M4, round 2). Brief: book section 31 (owner go 2026-12-06). Exploratory.

Implied vol is far smoother than realised. Speed and curvature of log implied variance (VXN for NQ, GVZ for GOLD since 2009;
CME iv30 for EURUSD since 2020-09) by a causal Savitzky-Golay quadratic over the last k+1 sessions of the IV series itself,
k = 5 / 10 / 20. Target and base as IV1: L1's daily model M3 + implied level + implied premium, next 1 and 5 sessions.
Compare base + IV speed  vs  base + IV speed + IV curvature (OLS, walk-forward C1 blocks; calibration rows only where the
target ended before the block). Pass: curvature gain > 0 in >= 70% of blocks on >= 2 of the 3, mean gain > 0 at all k.

    VTS_LINES=qlike python scripts/vol-term-structure/d2_implied.py
"""
import json

import numpy as np
import pandas as pd

import c1_calibration as C1
import d2_curvature as D2
import iv1_implied as IV
import l1_horizons as L1H
import u1_levels as U1
from common import TABLES

KS = (5, 10, 20)


def run(name):
    X = C1.features(name)
    fc = U1.lines(name, X["dates"])
    V = L1H.Vol(X, fc)
    D = L1H.frame_daily(V, X["dates"])
    D = D[X["valid"] & np.isfinite(V.sig2)].reset_index(drop=True)
    ivs = IV.iv(name).dropna()
    D["liv"] = ivs.reindex(pd.DatetimeIndex(D["date"])).to_numpy()
    res = {"instrument": name, "horizons": {}}
    for k in KS:
        fb, fcv = D2.sg_filters(k + 1)
        Wv = np.lib.stride_tricks.sliding_window_view(ivs.to_numpy(), k + 1)
        sp = pd.Series(np.r_[np.full(k, np.nan), Wv @ fb], index=ivs.index)
        cu = pd.Series(np.r_[np.full(k, np.nan), Wv @ fcv], index=ivs.index)
        D[f"sp{k}"] = sp.reindex(pd.DatetimeIndex(D["date"])).to_numpy()
        D[f"cu{k}"] = cu.reindex(pd.DatetimeIndex(D["date"])).to_numpy()
    for N, lab in ((1, "1d"), (5, "1w")):
        y, M = L1H.design_daily(D, N)
        last = D[f"b{N}"].to_numpy()
        B = np.c_[M["M3"], D["liv"] - last, D["liv"] - D["lsig"]]
        end = pd.to_datetime(D[f"end{N}"])
        out = {}
        for k in KS:
            A1 = np.c_[B, D[f"sp{k}"]]
            A2 = np.c_[A1, D[f"cu{k}"]]
            ok = np.isfinite(y) & np.isfinite(A2).all(1)
            g = []
            for c0, tb, t1 in C1.blocks():
                cal = ((D.date >= c0) & (D.date < tb) & (end < tb)).to_numpy() & ok
                te = ((D.date >= tb) & (D.date < t1)).to_numpy() & ok
                if cal.sum() < 200 or te.sum() < 20:
                    continue
                p1 = A1[te] @ np.linalg.lstsq(A1[cal], y[cal], rcond=None)[0]
                p2 = A2[te] @ np.linalg.lstsq(A2[cal], y[cal], rcond=None)[0]
                g.append(D2.r2(y[te], p2) - D2.r2(y[te], p1))
            out[f"k{k}"] = D2.summ(g)
        res["horizons"][lab] = out
        print(name, lab, out, flush=True)
    return res


if __name__ == "__main__":
    C1.LOG = open(C1.DATA / "d2_implied.log", "a", encoding="utf-8")
    out = {n: run(n) for n in IV.SRC}
    ok = {lab: sum(1 for n in out if all((out[n]["horizons"][lab][f"k{k}"]["share_positive"] or 0) >= 0.7
                                         and (out[n]["horizons"][lab][f"k{k}"]["mean_gain"] or 0) > 0 for k in KS)) for lab in ("1d", "1w")}
    res = {"rule": "pass if curvature gain > 0 in >= 70% of blocks and mean > 0 at all k, on >= 2 of NQ / GOLD / EURUSD",
           "passes": ok, "pass": any(v >= 2 for v in ok.values()), "instruments": out}
    (TABLES / "d2_implied.json").write_text(json.dumps(res, indent=1), encoding="utf-8")
    print("D2d:", ok, res["pass"])

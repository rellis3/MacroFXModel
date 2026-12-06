"""D2a-c: the second derivative, round 2 (C.OG M4). Brief: book section 31 (owner go 2026-12-06). Exploratory.

Speed and curvature are estimated TOGETHER by a causal Savitzky-Golay fit (a quadratic through the last w points, value at the
newest point), not by differencing twice. Windows: k = 15 / 30 / 60 min -> w = 2k/5 + 1 five-minute points (30 / 60 / 120 min
of history). Marks 05:00-20:00 are built so windows exist; rows from 07:00 are scored. Walk-forward C1 blocks.
  D2a  series = L1's expected change in vol over the next hour (M3, stage 1 fitted on the calibration window only).
       OLS: M3 + SG speed  vs  M3 + SG speed + SG curvature. Gain = R2 difference (share of the squared change explained).
  D2b  the same, with curvature only as flags: top / bottom tenth (thresholds from the calibration window).
  D2c  turning points: rows where 30-min (60-min) realised vol is above its value 30 (60) min earlier (vol rising). Target:
       30-min (60-min) realised vol over the NEXT 30 (60) min is lower than now (the burst peaks). Logistic: hour + forecast size
       + level vs the day + the recent activity profile (last 5 / 15 min vs the window, and the window H/2 earlier, so a spike
       about to leave the window is not credited to curvature) + SG speed of log realised vol  vs  + SG curvature. Gain = log-loss lift.
Pass: gain > 0 in >= 80% of blocks on >= 3 of the core 4, and the mean gain > 0 at all three k.

    VTS_LINES=qlike python scripts/vol-term-structure/d2_curvature.py [INSTR ...]
"""
import os
for _v in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS"):
    os.environ.setdefault(_v, "1")
import json
import sys
import time

import numpy as np
import pandas as pd
from numpy.lib.stride_tricks import sliding_window_view

try:
    import psutil
    psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception:
    pass

import c1_calibration as C1
import l1_horizons as L1H
import u1_levels as U1
from common import NMIN, TABLES

MARKS = np.arange(300, 1201, 5)
NMK = len(MARKS)
KS = (15, 30, 60)


def sg_filters(w):
    t = np.arange(-(w - 1), 1, dtype=float)
    P = np.linalg.pinv(np.c_[np.ones(w), t, t ** 2])          # rows: a, b, c
    return P[1], 2 * P[2]                                     # speed at t = 0 is b; curvature 2c


def sg(M, w):
    """M: sessions x marks. Returns speed, curvature (NaN where the window is incomplete)."""
    fb, fc = sg_filters(w)
    W = sliding_window_view(M, w, axis=1)                    # S x (NMK-w+1) x w
    sp = np.full(M.shape, np.nan)
    cu = np.full(M.shape, np.nan)
    sp[:, w - 1:] = W @ fb
    cu[:, w - 1:] = W @ fc
    return sp, cu


def r2(y, p):
    return float(1 - ((y - p) ** 2).sum() / (y ** 2).sum())


def ols(A, y):
    return np.linalg.lstsq(A, y, rcond=None)[0]


def summ(g):
    g = np.array(g)
    return {"blocks": len(g), "mean_gain": round(float(g.mean() * 100), 3) if len(g) else None,
            "share_positive": round(float((g > 0).mean()), 2) if len(g) else None}


def run(name):
    t0 = time.time()
    X = C1.features(name)
    fc = U1.lines(name, X["dates"])
    V = L1H.Vol(X, fc)
    S = len(X["dates"])
    good = np.where(X["valid"] & np.isfinite(V.sig2))[0]
    ss, mm = np.repeat(good, NMK), np.tile(MARKS, len(good))
    F = L1H.feats_intraday(V, ss, mm)
    F["s"], F["m"], F["date"] = ss, mm, X["dates"][ss]
    F = F.replace([np.inf, -np.inf], np.nan).reset_index(drop=True)
    col = ((F["m"] - MARKS[0]) // 5).to_numpy()
    res = {"instrument": name, "D2a": {}, "D2b": {}, "D2c": {}}
    y, M = L1H.design_intraday(F, 60)
    M3 = M["M3"]
    okr = np.isfinite(y) & np.isfinite(M3).all(1)
    score = (F["m"] >= 420).to_numpy()
    ga = {k: [] for k in KS}
    gb = {k: [] for k in KS}
    for c0, tb, t1 in C1.blocks():
        cal = ((F.date >= c0) & (F.date < tb)).to_numpy() & okr
        te = ((F.date >= tb) & (F.date < t1)).to_numpy() & okr & score
        if cal.sum() < 2000 or te.sum() < 300:
            continue
        b0 = ols(M3[cal], y[cal])
        blk = ((F.date >= c0) & (F.date < t1)).to_numpy()
        ec = np.where(blk & np.isfinite(M3).all(1), np.nan_to_num(M3) @ b0, np.nan)
        EM = np.full((S, NMK), np.nan)
        EM[F["s"].to_numpy(), col] = ec
        for k in KS:
            sp, cu = sg(EM, 2 * k // 5 + 1)
            spr, cur = sp[F["s"].to_numpy(), col], cu[F["s"].to_numpy(), col]
            ok2 = np.isfinite(spr) & np.isfinite(cur)
            c2, t2 = cal & ok2, te & ok2
            A1 = np.c_[M3, spr]
            A2 = np.c_[M3, spr, cur]
            p1 = A1[t2] @ ols(A1[c2], y[c2])
            p2 = A2[t2] @ ols(A2[c2], y[c2])
            ga[k].append(r2(y[t2], p2) - r2(y[t2], p1))
            lo, hi = np.nanquantile(cur[c2], [0.1, 0.9])
            A3 = np.c_[M3, spr, cur <= lo, cur >= hi].astype(float)
            p3 = A3[t2] @ ols(A3[c2], y[c2])
            gb[k].append(r2(y[t2], p3) - r2(y[t2], p1))
    for k in KS:
        res["D2a"][f"k{k}"], res["D2b"][f"k{k}"] = summ(ga[k]), summ(gb[k])
        C1.log(f"    {name} D2a k{k}: {res['D2a'][f'k{k}']}  D2b: {res['D2b'][f'k{k}']}")
    # ---- D2c turning points
    for H in (30, 60):
        R = np.full((S, NMK), np.nan)
        R[F["s"].to_numpy(), col] = F[f"r{H}"].to_numpy()
        lagH = np.full_like(R, np.nan)
        lagH[:, H // 5:] = R[:, :-(H // 5)]
        nxt = np.full_like(R, np.nan)
        nxt[:, :-(H // 5)] = R[:, H // 5:]
        rows_s, rows_j = np.where(np.isfinite(R) & np.isfinite(lagH) & np.isfinite(nxt) & (R > lagH) & (MARKS[None, :] >= 420)
                                  & (MARKS[None, :] + H <= NMIN))
        D = pd.DataFrame({"date": X["dates"][rows_s], "y": (nxt[rows_s, rows_j] < R[rows_s, rows_j]).astype(int),
                          "lsig": np.log(V.sig2[rows_s]), "lvl": R[rows_s, rows_j] - np.log(V.sig2[rows_s] / 22 * 1)})
        for w_ in (5, 15):                                   # recent activity profile: a spike about to leave the window is not curvature
            Rw = np.full((S, NMK), np.nan)
            Rw[F["s"].to_numpy(), col] = F[f"r{w_}"].to_numpy()
            D[f"a{w_}"] = Rw[rows_s, rows_j] - R[rows_s, rows_j]
        Rold = np.full((S, NMK), np.nan)                     # the part of the window that leaves next: vol H..H/2 min ago
        hs = H // 10
        Rold[:, hs:] = R[:, :-hs]
        D["aold"] = Rold[rows_s, rows_j] - R[rows_s, rows_j]
        hr = (MARKS[rows_j] // 60).clip(7, 19)
        for h in range(8, 20):
            D[f"hr_{h}"] = (hr == h).astype(float)
        base = ["lsig", "lvl", "a5", "a15", "aold"] + [f"hr_{h}" for h in range(8, 20)]
        for k in KS:
            sp, cu = sg(R, 2 * k // 5 + 1)
            D["sp"], D["cu"] = sp[rows_s, rows_j], cu[rows_s, rows_j]
            Dk = D.dropna()
            g = []
            for c0, tb, t1 in C1.blocks():
                cal, te = Dk[(Dk.date >= c0) & (Dk.date < tb)], Dk[(Dk.date >= tb) & (Dk.date < t1)]
                if len(cal) < 2000 or len(te) < 300:
                    continue
                P1 = C1.fit_pred(cal[base + ["sp"]].to_numpy(), cal.y.to_numpy(), te[base + ["sp"]].to_numpy(), 1.0, 2, len(base))
                P2 = C1.fit_pred(cal[base + ["sp", "cu"]].to_numpy(), cal.y.to_numpy(), te[base + ["sp", "cu"]].to_numpy(), 1.0, 2, len(base))
                l1, l2 = C1.ll_rows(P1, te.y.to_numpy()).sum(), C1.ll_rows(P2, te.y.to_numpy()).sum()
                g.append(1 - l2 / l1)
            res["D2c"][f"peak{H}|k{k}"] = {**summ(g), "base_rate_pct": round(float(Dk.y.mean() * 100), 1), "rows": int(len(Dk))}
            C1.log(f"    {name} D2c peak{H} k{k}: {res['D2c'][f'peak{H}|k{k}']}")
    (TABLES / f"d2_curvature_{name}.json").write_text(json.dumps(res, indent=1), encoding="utf-8")
    C1.log(f"  {name} D2 done {time.time() - t0:.0f}s")


if __name__ == "__main__":
    names = sys.argv[1:] or ["EURUSD", "GBPUSD", "GOLD", "NQ"]
    C1.LOG = open(C1.DATA / f"d2_{'_'.join(names)}.log", "a", encoding="utf-8")
    for n in names:
        run(n)

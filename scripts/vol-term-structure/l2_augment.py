"""M4b + J1: extra inputs to L1's expected change in vol. Brief: book section 30 (owner go 2026-12-05). Exploratory.

Base = L1 model M3 (expected change of log realised vol over the next H minutes; OLS, walk-forward C1 blocks), every
5-minute mark 07:00-20:00 London (marks from 05:00 are built so lags exist; only 07:00+ is scored).
  M4b (H = 60): stage 1 fits M3 on the calibration window; its expected change EC is computed for every row of the block;
       speed d1 = EC(m) - EC(m-k), acceleration d2 = d1(m) - d1(m-k), k in {15, 30, 60} (same session). Stage 2: M3 + d1,
       M3 + d1 + d2. Pass: acceleration adds R2 > 0 in >= 80% of blocks on >= 3 of the core 4, at all three k.
  J1 (H = 60 and 240): steady (bipower) vs jump split of the last 60 min, 240 min and the previous session: log BV minus
       the last-H log RV, and the jump share max(0, 1 - BV/RV). Pass: R2 gain > 0 in >= 80% of blocks on >= 3 of the core
       4, at both horizons.
R2 as L1 (share of the squared change explained, out of sample).

    VTS_LINES=qlike python scripts/vol-term-structure/l2_augment.py [INSTR ...]
"""
import os
for _v in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS"):
    os.environ.setdefault(_v, "1")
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
import l1_horizons as L1H
import u1_levels as U1
from common import NMIN, TABLES

MARKS = np.arange(300, 1201, 5)
KS = (15, 30, 60)


def jump_feats(X, ss, mm):
    r = X["r"]
    S = r.shape[0]
    a = np.abs(r)
    bp = np.concatenate([np.zeros((S, 2)), np.cumsum(a[:, 1:] * a[:, :-1], 1)], 1)       # bp[:, t] = sum_{i<t} |r_i||r_{i-1}|
    cr = np.concatenate([np.zeros((S, 1)), np.cumsum(r ** 2, 1)], 1)
    out = {}
    for W in (60, 240):
        a0 = np.maximum(mm - W, 1)
        rv = cr[ss, mm] - cr[ss, a0]
        bv = np.pi / 2 * (bp[ss, mm] - bp[ss, a0 + 1])
        out[f"js{W}"] = np.where(rv > 0, np.clip(1 - bv / np.where(rv > 0, rv, 1), 0, 1), 0)
        out[f"lbv{W}"] = np.log(np.maximum(bv, 1e-14) * W / np.maximum(mm - a0, 1))
    rvd, bvd = cr[:, -1], np.pi / 2 * bp[:, -1]
    jsd = np.where(rvd > 0, np.clip(1 - bvd / np.where(rvd > 0, rvd, 1), 0, 1), 0)
    prev = np.concatenate([[np.nan], jsd[:-1]])
    out["jsd"] = np.nan_to_num(prev[ss])
    pbv = np.concatenate([[np.nan], np.log(np.maximum(bvd, 1e-14))[:-1]])
    out["lbvd"] = pbv[ss]
    return pd.DataFrame(out)


def r2(y, p):
    return float(1 - ((y - p) ** 2).sum() / (y ** 2).sum())


def ols(A, y):
    return np.linalg.lstsq(A, y, rcond=None)[0]


def run(name):
    t0 = time.time()
    X = C1.features(name)
    fc = U1.lines(name, X["dates"])
    V = L1H.Vol(X, fc)
    good = np.where(X["valid"] & np.isfinite(V.sig2))[0]
    ss, mm = np.repeat(good, len(MARKS)), np.tile(MARKS, len(good))
    F = L1H.feats_intraday(V, ss, mm)
    F = pd.concat([F, jump_feats(X, ss, mm)], axis=1)
    F["s"], F["m"], F["date"] = ss, mm, X["dates"][ss]
    F = F.replace([np.inf, -np.inf], np.nan).reset_index(drop=True)
    C1.log(f"  {name}: {len(F)} marks {time.time() - t0:.0f}s")
    res = {"instrument": name, "M4b": {}, "J1": {}}
    for H in (60, 240):
        y_all, M_all = L1H.design_intraday(F, H)
        M3 = M_all["M3"]
        last = F[f"r{H}"].to_numpy()
        J = np.c_[F["js60"], F["js240"], F["jsd"], F["lbv60"] - last, F["lbv240"] - last, F["lbvd"] - last]
        okr = np.isfinite(y_all) & np.isfinite(M3).all(1) & np.isfinite(J).all(1)
        gains_j, gains = [], {k: {"speed": [], "accel": []} for k in KS}
        for c0, tb, t1 in C1.blocks():
            cal = ((F.date >= c0) & (F.date < tb)).to_numpy() & okr
            te = ((F.date >= tb) & (F.date < t1)).to_numpy() & okr & (F.m >= 420).to_numpy()
            if cal.sum() < 2000 or te.sum() < 300:
                continue
            # J1
            b0 = ols(M3[cal], y_all[cal])
            bj = ols(np.c_[M3, J][cal], y_all[cal])
            gains_j.append(r2(y_all[te], np.c_[M3, J][te] @ bj) - r2(y_all[te], M3[te] @ b0))
            if H != 60:
                continue
            # M4b: EC from the calibration fit, for every row of cal + test
            blk = ((F.date >= c0) & (F.date < t1)).to_numpy() & np.isfinite(M3).all(1)
            EC = pd.Series(np.where(blk, np.nan_to_num(M3) @ b0, np.nan))
            key = F["s"].to_numpy() * 10000 + F["m"].to_numpy()
            idx = pd.Series(np.arange(len(F)), index=key)
            for k in KS:
                lagk = idx.reindex(key - k).to_numpy()
                lag2 = idx.reindex(key - 2 * k).to_numpy()
                e0 = EC.to_numpy()
                e1 = np.where(np.isfinite(lagk), e0[np.nan_to_num(lagk, nan=0).astype(int)], np.nan)
                e2 = np.where(np.isfinite(lag2), e0[np.nan_to_num(lag2, nan=0).astype(int)], np.nan)
                d1 = e0 - e1
                d2 = d1 - (e1 - e2)
                ok2 = np.isfinite(d1) & np.isfinite(d2)
                c2, t2 = cal & ok2, te & ok2
                A0 = M3
                A1 = np.c_[M3, d1]
                A2 = np.c_[M3, d1, d2]
                p0 = A0[t2] @ ols(A0[c2], y_all[c2])
                p1 = A1[t2] @ ols(A1[c2], y_all[c2])
                p2 = A2[t2] @ ols(A2[c2], y_all[c2])
                gains[k]["speed"].append(r2(y_all[t2], p1) - r2(y_all[t2], p0))
                gains[k]["accel"].append(r2(y_all[t2], p2) - r2(y_all[t2], p1))
        gj = np.array(gains_j)
        res["J1"][f"{H}m"] = {"blocks": len(gj), "mean_gain_pp": round(float(gj.mean() * 100), 3),
                             "share_blocks_positive": round(float((gj > 0).mean()), 2)}
        C1.log(f"    {name} J1 {H}m: {res['J1'][f'{H}m']}")
        if H == 60:
            for k in KS:
                sp, ac = np.array(gains[k]["speed"]), np.array(gains[k]["accel"])
                res["M4b"][f"k{k}"] = {"blocks": len(ac), "speed_gain_pp": round(float(sp.mean() * 100), 3),
                                       "speed_share_positive": round(float((sp > 0).mean()), 2),
                                       "accel_gain_pp": round(float(ac.mean() * 100), 3),
                                       "accel_share_positive": round(float((ac > 0).mean()), 2)}
                C1.log(f"    {name} M4b k{k}: {res['M4b'][f'k{k}']}")
    (TABLES / f"l2_augment_{name}.json").write_text(json.dumps(res, indent=1), encoding="utf-8")
    C1.log(f"  {name} done {time.time() - t0:.0f}s")
    return res


if __name__ == "__main__":
    names = sys.argv[1:] or ["EURUSD", "GBPUSD", "GOLD", "NQ"]
    C1.LOG = open(C1.DATA / f"l2_{'_'.join(names)}.log", "a", encoding="utf-8")
    for n in names:
        run(n)

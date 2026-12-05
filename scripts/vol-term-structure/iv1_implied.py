"""IV1: does implied vol add to expected change in vol at 1 day / 1 week / 2 weeks? Brief: book section 30 (owner go
2026-12-05). Exploratory.

Base = L1 daily model M3 (log mean daily variance over the next N sessions minus the last N; inputs: realised over 1/5/10/20
sessions and the forecaster's sigma), one reading per session at 22:00 London. Added: log implied daily variance
(IV^2 / 252) minus the last N realised, and the variance risk premium log implied minus log forecaster variance. IV = that
date's close: VXN (NQ), GVZ (GOLD), Cboe close 21:15 London; CME iv30 (EURUSD). Walk-forward C1 blocks; calibration rows
only where the target window ended before the block (as L1). Pass: R2 gain > 0 in >= 70% of blocks at 1 week and 2 weeks,
on >= 2 of the 3.

    VTS_LINES=qlike python scripts/vol-term-structure/iv1_implied.py
"""
import json

import numpy as np
import pandas as pd

import c1_calibration as C1
import l1_horizons as L1H
import u1_levels as U1
from common import MAIN, TABLES

SRC = {"NQ": ("analysis/surfaces/cboe/VXN.csv", "CLOSE", 100), "GOLD": ("analysis/surfaces/cboe/GVZ.csv", "GVZ", 100),
       "EURUSD": ("oi_research_book/data/iv_daily_eur_usd.parquet", "iv30", 1)}


def iv(name):
    p, col, scale = SRC[name]
    f = MAIN / p
    d = pd.read_parquet(f) if p.endswith(".parquet") else pd.read_csv(f)
    d.columns = [c.strip() for c in d.columns]
    dc = "date" if "date" in d.columns else "DATE"
    d["date"] = pd.to_datetime(d[dc]).dt.normalize()
    v = pd.to_numeric(d[col], errors="coerce") / scale
    return pd.Series(np.log(v ** 2 / 252).to_numpy(), index=d["date"]).groupby(level=0).last()


def r2(y, p):
    return float(1 - ((y - p) ** 2).sum() / (y ** 2).sum())


def run(name):
    X = C1.features(name)
    fc = U1.lines(name, X["dates"])
    V = L1H.Vol(X, fc)
    D = L1H.frame_daily(V, X["dates"])
    D = D[X["valid"] & np.isfinite(V.sig2)].reset_index(drop=True)
    D["liv"] = iv(name).reindex(pd.DatetimeIndex(D["date"])).to_numpy()
    res = {"instrument": name, "iv": SRC[name][0], "iv_last": str(iv(name).dropna().index.max().date()), "horizons": {}}
    for N, lab in ((1, "1d"), (5, "1w"), (10, "2w")):
        y, M = L1H.design_daily(D, N)
        M3 = M["M3"]
        last = D[f"b{N}"].to_numpy()
        A = np.c_[M3, D["liv"] - last, D["liv"] - D["lsig"]]
        end = pd.to_datetime(D[f"end{N}"])
        ok = np.isfinite(y) & np.isfinite(A).all(1)
        gains = []
        for c0, tb, t1 in C1.blocks():
            cal = ((D.date >= c0) & (D.date < tb) & (end < tb)).to_numpy() & ok
            te = ((D.date >= tb) & (D.date < t1)).to_numpy() & ok
            if cal.sum() < 200 or te.sum() < 20:
                continue
            b0 = np.linalg.lstsq(M3[cal], y[cal], rcond=None)[0]
            b1 = np.linalg.lstsq(A[cal], y[cal], rcond=None)[0]
            gains.append((str(tb.date()), int(te.sum()), r2(y[te], A[te] @ b1) - r2(y[te], M3[te] @ b0)))
        g = np.array([x[2] for x in gains])
        res["horizons"][lab] = {"blocks": len(g), "mean_gain_pp": round(float(g.mean() * 100), 2) if len(g) else None,
                                "share_blocks_positive": round(float((g > 0).mean()), 2) if len(g) else None,
                                "per_block": [(a, n, round(v * 100, 2)) for a, n, v in gains]}
        print(name, lab, {k: v for k, v in res["horizons"][lab].items() if k != "per_block"}, flush=True)
    return res


if __name__ == "__main__":
    C1.LOG = open(C1.DATA / "iv1.log", "a", encoding="utf-8")
    out = {n: run(n) for n in SRC}
    ok = {lab: sum(1 for n in out if (out[n]["horizons"][lab]["share_blocks_positive"] or 0) >= 0.7) for lab in ("1w", "2w")}
    res = {"rule": "pass if R2 gain > 0 in >= 70% of blocks at 1w and 2w on >= 2 of NQ / GOLD / EURUSD",
           "passes": ok, "pass": all(v >= 2 for v in ok.values()), "instruments": out}
    (TABLES / "iv1_implied.json").write_text(json.dumps(res, indent=1), encoding="utf-8")
    print("IV1:", ok, res["pass"])
